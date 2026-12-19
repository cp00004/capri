// Capri's own Android launcher glue for the bundled OpenJDK runtime.
//
// This is deliberately small and self-contained: Capri does not exec a JVM
// binary or install another launcher app. Instead it updates the linker search
// path, pre-loads the runtime's shared libraries from Capri's private files
// directory, creates a JVM in-process through JNI_CreateJavaVM, and invokes
// the main class directly.

#include <jni.h>
#include <android/log.h>
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#define TAG "CapriJvm"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, TAG, __VA_ARGS__)

typedef void android_update_LD_LIBRARY_PATH_func(const char *ld_library_path);
typedef jint JNI_CreateJavaVM_func(JavaVM **pvm, void **penv, void *args);

static int preload(const char *runtime_dir, const char *relative) {
    char path[4096];
    snprintf(path, sizeof(path), "%s/%s", runtime_dir, relative);
    void *h = dlopen(path, RTLD_LAZY | RTLD_GLOBAL);
    if (!h) {
        LOGE("dlopen %s failed: %s", path, dlerror());
        return -1;
    }
    LOGI("preloaded %s", relative);
    return 0;
}

static void set_linker_path(const char *runtime_dir) {
    const char *old = getenv("LD_LIBRARY_PATH");
    char path[8192];
    if (old && old[0]) {
        snprintf(path, sizeof(path), "%s/lib:%s/lib/server:%s", runtime_dir, runtime_dir, old);
    } else {
        snprintf(path, sizeof(path), "%s/lib:%s/lib/server", runtime_dir, runtime_dir);
    }
    setenv("LD_LIBRARY_PATH", path, 1);

    // bionic caches the library search path in the linker. PojavLauncher and
    // other Android JVM launchers use this private libdl hook to refresh it.
    void *libdl = dlopen("libdl.so", RTLD_LAZY);
    if (libdl) {
        android_update_LD_LIBRARY_PATH_func *update =
                (android_update_LD_LIBRARY_PATH_func *) dlsym(libdl, "android_update_LD_LIBRARY_PATH");
        if (!update) {
            update = (android_update_LD_LIBRARY_PATH_func *) dlsym(libdl, "__loader_android_update_LD_LIBRARY_PATH");
        }
        if (update) {
            update(path);
            LOGI("updated linker path: %s", path);
        } else {
            LOGI("linker update symbol unavailable; using LD_LIBRARY_PATH=%s", path);
        }
    }
}

static char **to_c_strings(JNIEnv *env, jobjectArray array, int *out_count) {
    int count = array ? (*env)->GetArrayLength(env, array) : 0;
    char **result = (char **) calloc((size_t) count + 1, sizeof(char *));
    if (!result) return NULL;
    for (int i = 0; i < count; i++) {
        jstring s = (jstring) (*env)->GetObjectArrayElement(env, array, i);
        if (!s) {
            result[i] = strdup("");
            continue;
        }
        const char *utf = (*env)->GetStringUTFChars(env, s, NULL);
        result[i] = strdup(utf ? utf : "");
        if (utf) (*env)->ReleaseStringUTFChars(env, s, utf);
        (*env)->DeleteLocalRef(env, s);
    }
    *out_count = count;
    return result;
}

static void free_c_strings(char **strings, int count) {
    if (!strings) return;
    for (int i = 0; i < count; i++) free(strings[i]);
    free(strings);
}

static void redirect_output_to_file(const char *work_dir) {
    char log_path[4096];
    snprintf(log_path, sizeof(log_path), "%s/jvm.log", work_dir);
    int fd = open(log_path, O_WRONLY | O_CREAT | O_TRUNC, 0600);
    if (fd < 0) {
        LOGE("cannot open %s: %s", log_path, strerror(errno));
        return;
    }
    dup2(fd, STDOUT_FILENO);
    dup2(fd, STDERR_FILENO);
    if (fd > STDERR_FILENO) close(fd);
}

static void log_output_file(const char *work_dir, const char *label) {
    char log_path[4096];
    snprintf(log_path, sizeof(log_path), "%s/jvm.log", work_dir);
    FILE *f = fopen(log_path, "rb");
    if (!f) return;
    char line[2048];
    while (fgets(line, sizeof(line), f)) {
        size_t n = strlen(line);
        while (n > 0 && (line[n - 1] == '\n' || line[n - 1] == '\r')) line[--n] = 0;
        if (n > 0) LOGI("jvm(%s): %s", label, line);
    }
    fclose(f);
}

static void log_pending_output(const char *work_dir) {
    log_output_file(work_dir, "previous");
}

JNIEXPORT jint JNICALL
Java_com_capri_app_CapriJvm_launch(JNIEnv *env, jclass clazz, jstring j_runtime_dir,
        jstring j_work_dir, jstring j_main_class, jobjectArray j_jvm_args, jobjectArray j_program_args) {
    (void) clazz;
    const char *runtime_dir = (*env)->GetStringUTFChars(env, j_runtime_dir, NULL);
    const char *work_dir = (*env)->GetStringUTFChars(env, j_work_dir, NULL);
    const char *main_class = (*env)->GetStringUTFChars(env, j_main_class, NULL);
    if (!runtime_dir || !work_dir || !main_class) {
        LOGE("missing runtime/work directory or main class");
        if (runtime_dir) (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        if (work_dir) (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        if (main_class) (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return -2;
    }

    LOGI("starting OpenJDK runtime at %s (work=%s, main=%s)", runtime_dir, work_dir, main_class);
    setenv("JAVA_HOME", runtime_dir, 1);
    setenv("HOME", work_dir, 1);
    char tmpdir[4096];
    snprintf(tmpdir, sizeof(tmpdir), "%s/tmp", work_dir);
    setenv("TMPDIR", tmpdir, 1);
    set_linker_path(runtime_dir);

    if (chdir(work_dir) != 0) {
        LOGE("chdir(%s) failed: %s", work_dir, strerror(errno));
    }

    // Log any error output left behind by a previous attempt.
    log_pending_output(work_dir);

    // Preload the runtime libraries by absolute path. This avoids relying on
    // the linker namespace finding Capri's private files directory by soname.
    const char *libs[] = {
            "lib/server/libjvm.so",
            "lib/libverify.so",
            "lib/libjava.so",
            "lib/libnet.so",
            "lib/libnio.so",
            "lib/libzip.so",
            "lib/libjimage.so",
            "lib/libinstrument.so",
            "lib/libmanagement.so",
            "lib/libmanagement_ext.so",
            "lib/libmanagement_agent.so",
            "lib/libextnet.so",
            "lib/libjaas.so",
            "lib/libprefs.so",
            "lib/librmi.so",
            "lib/libsctp.so",
            "lib/libdt_socket.so",
            "lib/libjdwp.so",
            "lib/libsyslookup.so",
            "lib/libj2pkcs11.so",
            "lib/libj2gss.so",
            "lib/libmlib_image.so",
            "lib/libjavajpeg.so",
            "lib/libawt.so",
            "lib/libawt_headless.so",
            "lib/libfreetype.so",
            "lib/liblcms.so",
            "lib/libfontmanager.so",
            "lib/libjawt.so",
    };
    for (size_t i = 0; i < sizeof(libs) / sizeof(libs[0]); i++) {
        preload(runtime_dir, libs[i]);
    }

    char jvm_path[4096];
    snprintf(jvm_path, sizeof(jvm_path), "%s/lib/server/libjvm.so", runtime_dir);
    void *libjvm = dlopen(jvm_path, RTLD_LAZY | RTLD_GLOBAL);
    if (!libjvm) {
        LOGE("cannot load %s: %s", jvm_path, dlerror());
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return -3;
    }
    JNI_CreateJavaVM_func *create_vm =
            (JNI_CreateJavaVM_func *) dlsym(libjvm, "JNI_CreateJavaVM");
    if (!create_vm) {
        LOGE("JNI_CreateJavaVM missing from %s", jvm_path);
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return -4;
    }

    int jvm_argc = 0;
    char **jvm_argv = to_c_strings(env, j_jvm_args, &jvm_argc);
    if (!jvm_argv) {
        LOGE("out of memory preparing JVM options");
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return -5;
    }

    JavaVMOption *options = (JavaVMOption *) calloc((size_t) jvm_argc + 4, sizeof(JavaVMOption));
    if (!options) {
        free_c_strings(jvm_argv, jvm_argc);
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return -5;
    }
    int option_count = 0;
    for (int i = 0; i < jvm_argc; i++) {
        if (jvm_argv[i][0] != '-') continue;
        options[option_count].optionString = jvm_argv[i];
        options[option_count].extraInfo = NULL;
        LOGI("jvm option: %s", jvm_argv[i]);
        option_count++;
    }

    redirect_output_to_file(work_dir);

    JavaVMInitArgs vm_args;
    memset(&vm_args, 0, sizeof(vm_args));
    vm_args.version = JNI_VERSION_1_6;
    vm_args.nOptions = option_count;
    vm_args.options = options;
    vm_args.ignoreUnrecognized = JNI_FALSE;

    JavaVM *jvm = NULL;
    JNIEnv *jenv = NULL;
    jint rc = create_vm(&jvm, (void **) &jenv, &vm_args);
    LOGI("JNI_CreateJavaVM returned %d", (int) rc);
    if (rc != JNI_OK || !jenv) {
        log_output_file(work_dir, "create");
        free(options);
        free_c_strings(jvm_argv, jvm_argc);
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return rc == JNI_OK ? -6 : rc;
    }

    // Call main(String[]) on the requested class.
    const char *classpath = NULL;
    for (int i = 0; i < jvm_argc; i++) {
        if (strncmp(jvm_argv[i], "-Djava.class.path=", 18) == 0) {
            classpath = jvm_argv[i] + 18;
        }
    }
    if (classpath) {
        struct stat st;
        if (stat(classpath, &st) == 0) {
            LOGI("classpath entry %s size=%ld", classpath, (long) st.st_size);
        } else {
            LOGE("classpath entry %s stat failed: %s", classpath, strerror(errno));
        }
        FILE *cf = fopen(classpath, "rb");
        if (cf) {
            unsigned char magic[4] = {0};
            size_t got = fread(magic, 1, 4, cf);
            fclose(cf);
            LOGI("classpath magic %02x %02x %02x %02x (read %zu)", magic[0], magic[1], magic[2], magic[3], got);
        }
    }
    int prog_argc = 0;
    char **prog_argv = to_c_strings(env, j_program_args, &prog_argc);

    // FindClass resolves against the nearest Java caller; with no Java frames
    // on the HotSpot stack it would use the bootstrap loader and miss the
    // application classpath. Ask the system class loader explicitly instead.
    jclass class_cls = (*jenv)->FindClass(jenv, "java/lang/Class");
    jclass loader_cls = (*jenv)->FindClass(jenv, "java/lang/ClassLoader");
    jmethodID get_system_loader = loader_cls
            ? (*jenv)->GetStaticMethodID(jenv, loader_cls, "getSystemClassLoader", "()Ljava/lang/ClassLoader;")
            : NULL;
    jmethodID for_name = class_cls
            ? (*jenv)->GetStaticMethodID(jenv, class_cls, "forName",
                    "(Ljava/lang/String;ZLjava/lang/ClassLoader;)Ljava/lang/Class;")
            : NULL;
    jstring j_main_name = (*jenv)->NewStringUTF(jenv, main_class);
    jobject loader = (get_system_loader && loader_cls)
            ? (*jenv)->CallStaticObjectMethod(jenv, loader_cls, get_system_loader)
            : NULL;
    jclass main_cls = (for_name && class_cls)
            ? (jclass) (*jenv)->CallStaticObjectMethod(jenv, class_cls, for_name,
                    j_main_name, JNI_TRUE, loader)
            : NULL;
    if (!main_cls) {
        LOGI("loading class %s failed", main_class);
        (*jenv)->ExceptionDescribe(jenv);
        (*jenv)->ExceptionClear(jenv);
        log_output_file(work_dir, "find");
        free_c_strings(prog_argv, prog_argc);
        free(options);
        free_c_strings(jvm_argv, jvm_argc);
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return 1;
    }
    jmethodID main_method = (*jenv)->GetStaticMethodID(jenv, main_cls, "main", "([Ljava/lang/String;)V");
    if (!main_method) {
        LOGI("main(String[]) not found on %s", main_class);
        (*jenv)->ExceptionDescribe(jenv);
        (*jenv)->ExceptionClear(jenv);
        log_output_file(work_dir, "main");
        free_c_strings(prog_argv, prog_argc);
        free(options);
        free_c_strings(jvm_argv, jvm_argc);
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return 1;
    }

    jclass string_cls = (*jenv)->FindClass(jenv, "java/lang/String");
    jobjectArray jargs = (*jenv)->NewObjectArray(jenv, prog_argc, string_cls, NULL);
    for (int i = 0; i < prog_argc; i++) {
        jstring s = (*jenv)->NewStringUTF(jenv, prog_argv[i]);
        (*jenv)->SetObjectArrayElement(jenv, jargs, i, s);
        (*jenv)->DeleteLocalRef(jenv, s);
    }
    LOGI("invoking %s.main with %d args", main_class, prog_argc);
    (*jenv)->CallStaticVoidMethod(jenv, main_cls, main_method, jargs);
    jint exit_code = 0;
    if ((*jenv)->ExceptionCheck(jenv)) {
        LOGI("Java main threw an exception");
        (*jenv)->ExceptionDescribe(jenv);
        (*jenv)->ExceptionClear(jenv);
        exit_code = 1;
    } else {
        LOGI("Java main returned normally");
    }
    log_output_file(work_dir, "run");

    // Do not call DestroyJavaVM here: HotSpot's teardown is unsafe inside an
    // Android app process that is still running ART/WebView threads.
    free_c_strings(prog_argv, prog_argc);
    free(options);
    free_c_strings(jvm_argv, jvm_argc);
    (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
    (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
    (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
    return exit_code;
}
