// Capri's own Android launcher glue for the bundled OpenJDK runtime.
//
// This is deliberately small and self-contained: Capri does not exec a JVM
// binary or install another launcher app. Instead it updates the linker search
// path, pre-loads the runtime's shared libraries from Capri's private files
// directory, creates a JVM in-process through JNI_CreateJavaVM, and invokes
// the main class directly.

#include <jni.h>
#include <android/log.h>
#include <android/native_window.h>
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
#include <signal.h>
#include <execinfo.h>

#define TAG "CapriJvm"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, TAG, __VA_ARGS__)

// Write a diagnostic marker to external storage so we can diagnose native
// crashes that kill the process before any Java-level error overlay or crash
// report can be shown. Written to both capri-diag/ and Download/Capri/ so at
// least one copy is accessible via adb pull.
static void write_diag_file(const char *phase, const char *message) {
    const char *bases[] = {
        "/storage/emulated/0/Android/data/com.capri.app/files/capri-diag",
        "/storage/emulated/0/Download/Capri",
    };
    for (int bi = 0; bi < 2; bi++) {
        char path[4096];
        snprintf(path, sizeof(path), "%s/launch-%s.txt", bases[bi], phase);
        FILE *f = fopen(path, "wb");
        if (!f) continue;
        fprintf(f, "=== Capri Native Launch Diagnostics ===\n");
        fprintf(f, "Phase: %s\n", phase);
        if (message) fprintf(f, "Message: %s\n", message);
        fprintf(f, "=== End ===\n");
        fflush(f);
        fsync(fileno(f));
        fclose(f);
    }
}

// Signal handler for native crashes (SIGSEGV, SIGABRT, SIGBUS) that occur
// inside Minecraft's own code after main() is invoked. Writes a diagnostic
// marker before the process terminates, so we can see that the crash happened
// inside Minecraft rather than in Capri's JVM launch code.
static void crash_handler(int sig) {
    const char *name = "unknown";
    switch (sig) {
        case SIGSEGV: name = "SIGSEGV"; break;
        case SIGABRT: name = "SIGABRT"; break;
        case SIGBUS:  name = "SIGBUS"; break;
    }
    write_diag_file("NATIVE_CRASH", name);
    // Re-raise so the process still terminates with the original signal.
    signal(sig, SIG_DFL);
    raise(sig);
}

typedef void android_update_LD_LIBRARY_PATH_func(const char *ld_library_path);
typedef jint JNI_CreateJavaVM_func(JavaVM **pvm, void **penv, void *args);
extern int capri_egl_width(void);
extern int capri_egl_height(void);
extern ANativeWindow *capri_egl_get_native_window(void);

// GLFW wrappers: Minecraft's LWJGL3 calls glfwCreateWindow which conflicts with
// Capri's existing SurfaceView on Android. These wrappers make GLFW use Capri's
// existing SurfaceView surface instead of creating a conflicting native window.
// Symbols are made globally visible via dlopen(RTLD_GLOBAL) before libglfw.so
// is loaded by LWJGL, so the dynamic linker uses our wrappers instead.
static void *g_real_dlopen = NULL;

// Real glfwPollEvents from the game's libglfw.so, cached in
// init_glfw_jni_bridge(). Because Capri's glfw* wrappers are interposed
// globally (make_symbols_global), Minecraft's LWJGL3 glfwPollEvents() would
// otherwise resolve to our own no-op wrapper and libglfw.so's Android input
// queue would never be drained -- every injected touch/mouse/key event would
// silently pile up. This is exactly how MojoLauncher works: it lets the real
// glfwPollEvents run each frame.
typedef void (*glfw_poll_events_fn)(void);
static glfw_poll_events_fn g_real_glfw_poll_events = NULL;

// The remaining real libglfw.so entry points, cached from the game's
// libglfw.so handle in init_glfw_jni_bridge(). Modern (LWJGL3) Minecraft must
// drive GLFW itself -- exactly the way MojoLauncher does -- so these wrappers
// forward instead of faking:
//   * only libglfw.so's own glfwCreateWindow() reaches _glfwCreateWindowAndroid(),
//     which sets surfaceOwner (required by android_dequeue_event(), otherwise
//     every injected touch/mouse/key event is dropped) and creates the real EGL
//     context/surface on the ANativeWindow Capri handed over;
//   * only libglfw.so's glfwMakeContextCurrent() binds that context to Minecraft's
//     Render thread (otherwise it aborts with "No context is current");
//   * only libglfw.so's glfwInit() initialises the Android input queue.
typedef void *(*glfw_create_window_fn)(int, int, const char *, void *, void *);
typedef void (*glfw_make_context_current_fn)(void *);
typedef void (*glfw_swap_buffers_fn)(void *);
typedef int (*glfw_init0_fn)(void);
static glfw_create_window_fn g_real_glfw_create_window = NULL;
static glfw_make_context_current_fn g_real_glfw_make_context_current = NULL;
static glfw_swap_buffers_fn g_real_glfw_swap_buffers = NULL;
static glfw_init0_fn g_real_glfw_init = NULL;

static void *real_glfwCreateWindow(int w, int h, const char *title, void *monitor, void *share);
static void real_glfwMakeContextCurrent(void *window);
static void real_glfwSwapBuffers(void *window);
static int real_glfwInit(void);
static void real_glfwTerminate(void);
static int real_glfwWindowShouldClose(void *window);
static void real_glfwPollEvents(void);
static void real_glfwGetFramebufferSize(void *window, int *w, int *h);
static void real_glfwGetWindowSize(void *window, int *w, int *h);

void *glfwCreateWindow(int w, int h, const char *title, void *monitor, void *share) {
    // Hand creation to libglfw.so exactly like MojoLauncher does. This is the one
    // path that runs _glfwCreateWindowAndroid(): it sets surfaceOwner (without
    // which android_dequeue_event() drops every input event) and builds the real
    // EGL context surface on the ANativeWindow Capri already attached with
    // capri_glfw_set_native_window().
    if (g_real_glfw_create_window) {
        void *win = g_real_glfw_create_window(w, h, title, monitor, share);
        LOGI("glfwCreateWindow -> libglfw window=%p (%dx%d)", win, w, h);
        if (!win) LOGE("libglfw glfwCreateWindow returned NULL (no EGL surface?)");
        return win;
    }
    ANativeWindow *win = capri_egl_get_native_window();
    LOGI("glfwCreateWindow wrapper: returning Capri SurfaceView ANativeWindow=%p", win);
    return win;
}

void glfwMakeContextCurrent(void *window) {
    // Let libglfw.so bind its own EGL context to the calling thread. Minecraft
    // creates its window on one thread and renders on the "Render thread", so a
    // no-op here leaves that thread with no current context and the JVM aborts
    // ("No context is current") inside RenderSystem.initRenderer.
    if (g_real_glfw_make_context_current) g_real_glfw_make_context_current(window);
}

void glfwSwapBuffers(void *window) {
    // Present through libglfw.so's EGL surface (MojoLauncher's path), then signal
    // Capri's "Launching Minecraft..." overlay that the first frame is on screen
    // (idempotent).
    if (g_real_glfw_swap_buffers) g_real_glfw_swap_buffers(window);
    extern void capri_notify_first_frame(void);
    capri_notify_first_frame();
}

int glfwInit(void) {
    // Run libglfw.so's real platform init (monitors, input queue, EGL). The
    // Android input queue is created here; skipping this loses every event.
    if (g_real_glfw_init) return g_real_glfw_init();
    return 1;
}

void glfwTerminate(void) {
    // No-op: Don't terminate GLFW (Capri owns the surface).
}

int glfwWindowShouldClose(void *window) {
    (void) window;
    return 0; // Don't close
}

void glfwPollEvents(void) {
    // Forward to libglfw.so's real poll so its Android input queue is drained
    // each frame (the same path MojoLauncher relies on). Without this, all
    // touch/mouse/key events Capri injects never reach Minecraft.
    if (g_real_glfw_poll_events) g_real_glfw_poll_events();
}

void glfwGetFramebufferSize(void *window, int *w, int *h) {
    if (w) *w = capri_egl_width();
    if (h) *h = capri_egl_height();
}

void glfwGetWindowSize(void *window, int *w, int *h) {
    if (w) *w = capri_egl_width();
    if (h) *h = capri_egl_height();
}

// Make libcaprijvm.so's symbols globally visible so the dynamic linker uses
// our glfw* wrappers instead of libglfw.so's versions when LWJGL loads libglfw.so.
static void make_symbols_global(void) {
    void *self = dlopen("libcaprijvm.so", RTLD_NOW | RTLD_GLOBAL | RTLD_NOLOAD);
    if (!self) {
        LOGE("dlopen self RTLD_GLOBAL failed: %s", dlerror());
    } else {
        LOGI("libcaprijvm.so symbols made globally visible");
    }
}

static JavaVM *g_jvm = NULL;
static char *g_classpath = NULL;
static jclass g_input_class = NULL;
static jmethodID g_mid_key = NULL;
static jmethodID g_mid_mouse_move = NULL;
static jmethodID g_mid_mouse_button = NULL;
static jmethodID g_mid_grab = NULL;
static jmethodID g_mid_grabbed = NULL;
static jmethodID g_mid_mouse_delta = NULL;
static jmethodID g_mid_mouse_scroll = NULL;
static jmethodID g_mid_resize = NULL;

static int g_input_log_count = 0;

// True when the running game is LWJGL 3 / GLFW (Minecraft 1.13+). Detected from
// the JVM args below. When false the game uses Capri's LWJGL2 AndroidDisplay
// input bridge instead of the GLFW input queue, so we must NOT route input to
// the (never-polled) GLFW queue.
static int g_is_lwjgl3 = 0;
// Latest known surface size in pixels. Used to convert normalized touch
// coordinates back to display pixels for the AndroidDisplay (LWJGL2) bridge.
static int g_input_w = 0;
static int g_input_h = 0;

// Direct LWJGL3 (Mojo) libglfw.so input hooks so touch taps & overlay buttons
// work on Minecraft 1.13+ (including 26.2) where AndroidDisplay does not exist.
typedef void (*glfw_mouse_pos_fn)(JNIEnv *, jclass, jdouble, jdouble);
typedef void (*glfw_mouse_pos_norm_fn)(double, double);
typedef void (*glfw_mouse_delta_fn)(double, double);
typedef int (*glfw_get_cursor_mode_fn)(void);
typedef void (*glfw_mouse_btn_fn)(JNIEnv *, jclass, jint, jint, jint);
typedef void (*glfw_key_fn)(JNIEnv *, jclass, jint, jint, jint);
static glfw_mouse_pos_fn g_glfw_send_mouse_pos = NULL;
static glfw_mouse_pos_norm_fn g_glfw_send_mouse_pos_norm = NULL;
static glfw_mouse_delta_fn g_glfw_send_mouse_delta = NULL;
static glfw_get_cursor_mode_fn g_glfw_get_cursor_mode = NULL;
static glfw_mouse_btn_fn g_glfw_send_mouse_btn = NULL;
static glfw_key_fn g_glfw_send_key = NULL;

static int lwjgl2_to_glfw_key(int code) {
    switch (code) {
        case 1: return 256;   // ESC
        case 2: return 49;    // 1
        case 3: return 50;    // 2
        case 4: return 51;    // 3
        case 5: return 52;    // 4
        case 6: return 53;    // 5
        case 7: return 54;    // 6
        case 8: return 55;    // 7
        case 9: return 56;    // 8
        case 10: return 57;   // 9
        case 15: return 258;  // TAB
        case 16: return 81;   // Q (DROP)
        case 17: return 87;   // W
        case 18: return 69;   // E (INV)
        case 20: return 84;   // T (CHAT)
        case 28: return 257;  // ENTER
        case 29: return 341;  // LCTRL (RUN)
        case 30: return 65;   // A
        case 31: return 83;   // S
        case 32: return 68;   // D
        case 33: return 70;   // F (OFFHAND)
        case 42: return 340;  // LSHIFT (SNEAK)
        case 57: return 32;   // SPACE (JUMP)
        case 59: return 290;  // F1
        case 61: return 292;  // F3
        case 62: return 293;  // F4
        case 63: return 294;  // F5 (3RD)
        case 64: return 295;  // F6
        default: return 0;
    }
}

static JNIEnv *attach_game_env(void) {
    if (!g_jvm) return NULL;
    JNIEnv *env = NULL;
    jint rc = (*g_jvm)->GetEnv(g_jvm, (void **) &env, JNI_VERSION_1_6);
    if (rc == JNI_OK && env) return env;
    if ((*g_jvm)->AttachCurrentThread(g_jvm, &env, NULL) == JNI_OK) return env;
    return NULL;
}

static void cache_input_bridge(JNIEnv *jenv) {
    jclass class_cls = (*jenv)->FindClass(jenv, "java/lang/Class");
    jclass loader_cls = (*jenv)->FindClass(jenv, "java/lang/ClassLoader");
    if (!class_cls || !loader_cls) return;
    jmethodID get_system_loader = (*jenv)->GetStaticMethodID(jenv, loader_cls, "getSystemClassLoader", "()Ljava/lang/ClassLoader;");
    jmethodID for_name = (*jenv)->GetStaticMethodID(jenv, class_cls, "forName", "(Ljava/lang/String;ZLjava/lang/ClassLoader;)Ljava/lang/Class;");
    if (!get_system_loader || !for_name) return;
    jobject loader = (*jenv)->CallStaticObjectMethod(jenv, loader_cls, get_system_loader);
    jstring name = (*jenv)->NewStringUTF(jenv, "com.capri.engine.CapriInput");
    jclass input_cls = (jclass) (*jenv)->CallStaticObjectMethod(jenv, class_cls, for_name, name, JNI_TRUE, loader);
    if (!input_cls) {
        (*jenv)->ExceptionClear(jenv);
        LOGE("input bridge class not found on game classpath");
        return;
    }
    g_input_class = (jclass) (*jenv)->NewGlobalRef(jenv, input_cls);
    g_mid_key = (*jenv)->GetStaticMethodID(jenv, g_input_class, "key", "(IZ)V");
    g_mid_mouse_move = (*jenv)->GetStaticMethodID(jenv, g_input_class, "mouseMove", "(II)V");
    g_mid_mouse_button = (*jenv)->GetStaticMethodID(jenv, g_input_class, "mouseButton", "(IZ)V");
    g_mid_grab = (*jenv)->GetStaticMethodID(jenv, g_input_class, "grab", "(Z)V");
    g_mid_grabbed = (*jenv)->GetStaticMethodID(jenv, g_input_class, "grabbed", "()Z");
    g_mid_mouse_delta = (*jenv)->GetStaticMethodID(jenv, g_input_class, "mouseDelta", "(FF)V");
    g_mid_mouse_scroll = (*jenv)->GetStaticMethodID(jenv, g_input_class, "mouseScroll", "(II)V");
    g_mid_resize = (*jenv)->GetStaticMethodID(jenv, g_input_class, "resize", "(II)V");
    // AndroidDisplay initializes its static size to a desktop default (1280x800).
    // Apply the real Surface size after loading the bridge so Minecraft renders
    // across the full Android window instead of a small corner of it.
    if (g_mid_resize) {
        jint width = capri_egl_width();
        jint height = capri_egl_height();
        if (width > 0 && height > 0) {
            (*jenv)->CallStaticVoidMethod(jenv, g_input_class, g_mid_resize, width, height);
            g_input_w = (int) width;
            g_input_h = (int) height;
            LOGI("Android display size set to EGL surface %dx%d", width, height);
        } else {
            LOGE("Android display resize skipped: EGL size unavailable %dx%d", width, height);
        }
        if ((*jenv)->ExceptionCheck(jenv)) (*jenv)->ExceptionClear(jenv);
    }
    LOGI("input bridge ready");
}

// Exact path of the libglfw.so loaded by LWJGL3 (from org.lwjgl.librarypath /
// java.library.path). Shared with capri_egl.c so surface callbacks reach the
// same copy of libglfw.so that Minecraft's GLFW JNI bridge initialized.
static char g_glfw_path[4096] = {0};
const char *capri_glfw_path(void) { return g_glfw_path[0] ? g_glfw_path : NULL; }

// MojoExec.prepareEgl() configures libmojoexec.so's global renderspec: it makes
// GLFW translate desktop OpenGL contexts to GLES2 via GL4ES and supplies the
// EGL client library handle. Without it, LWJGL3 requests OpenGL 3.3 core and
// glfwCreateWindow fails with GLFW_API_UNAVAILABLE ("Driver does not support
// OpenGL") on Android.
static void prepare_mojoexec_egl(JNIEnv *jenv) {
    void *mh = dlopen("libmojoexec.so", RTLD_NOW | RTLD_GLOBAL);
    if (!mh) {
        LOGE("MojoExec EGL setup skipped: libmojoexec.so unavailable (%s)", dlerror());
        return;
    }
    typedef jboolean (*prepare_egl_fn)(JNIEnv *, jclass, jstring, jboolean, jboolean, jint);
    prepare_egl_fn prepare = (prepare_egl_fn) dlsym(mh, "Java_git_artdeell_mojoexec_MojoExec_prepareEgl");
    if (!prepare) {
        LOGE("MojoExec EGL setup skipped: prepareEgl symbol missing");
        return;
    }
    // Prefer libmobileglues.so (full OpenGL 3.3+/GLSL 330 translator for Minecraft 26.2),
    // falling back to libglshim.so -> libgl4es_114.so for older versions.
    const char *gl_lib = "libmobileglues.so";
    void *test_gl = dlopen(gl_lib, RTLD_NOW | RTLD_NOLOAD);
    if (!test_gl) test_gl = dlopen(gl_lib, RTLD_NOW | RTLD_GLOBAL);
    int gles_ver = 3;
    if (!test_gl) {
        gl_lib = "libglshim.so";
        test_gl = dlopen(gl_lib, RTLD_NOW | RTLD_NOLOAD);
        if (!test_gl) test_gl = dlopen(gl_lib, RTLD_NOW | RTLD_GLOBAL);
    }
    if (!test_gl) {
        gl_lib = "libgl4es_114.so";
        gles_ver = 2;
    }
    jstring egl_path = (*jenv)->NewStringUTF(jenv, gl_lib);
    jboolean ok = prepare(jenv, NULL, egl_path, JNI_FALSE, JNI_TRUE, gles_ver);
    if ((*jenv)->ExceptionCheck(jenv)) (*jenv)->ExceptionClear(jenv);
    if (egl_path) (*jenv)->DeleteLocalRef(jenv, egl_path);
    LOGI("MojoExec EGL setup (%s -> GLES%d): %s", gl_lib, gles_ver, ok ? "ok" : "failed");
}

static void *open_game_glfw(JNIEnv *jenv, char *out_path, size_t out_cap) {
    jclass sys_cls = (*jenv)->FindClass(jenv, "java/lang/System");
    if (!sys_cls) { (*jenv)->ExceptionClear(jenv); return NULL; }
    jmethodID get_property = (*jenv)->GetStaticMethodID(jenv, sys_cls, "getProperty",
            "(Ljava/lang/String;)Ljava/lang/String;");
    if (!get_property) return NULL;
    const char *props[] = { "org.lwjgl.librarypath", "java.library.path" };
    for (size_t pi = 0; pi < sizeof(props) / sizeof(props[0]); pi++) {
        jstring key = (*jenv)->NewStringUTF(jenv, props[pi]);
        jstring val = (jstring) (*jenv)->CallStaticObjectMethod(jenv, sys_cls, get_property, key);
        (*jenv)->DeleteLocalRef(jenv, key);
        if (!val) { (*jenv)->ExceptionClear(jenv); continue; }
        const char *s = (*jenv)->GetStringUTFChars(jenv, val, NULL);
        if (s) {
            const char *p = s;
            while (p && *p) {
                const char *end = strchr(p, ':');
                size_t len = end ? (size_t) (end - p) : strlen(p);
                if (len > 0 && len + sizeof("/libglfw.so") < out_cap) {
                    memcpy(out_path, p, len);
                    memcpy(out_path + len, "/libglfw.so", sizeof("/libglfw.so"));
                    void *h = dlopen(out_path, RTLD_NOW | RTLD_GLOBAL);
                    if (h) {
                        snprintf(g_glfw_path, sizeof(g_glfw_path), "%s", out_path);
                        (*jenv)->ReleaseStringUTFChars(jenv, val, s);
                        (*jenv)->DeleteLocalRef(jenv, val);
                        return h;
                    }
                }
                p = end ? end + 1 : NULL;
            }
            (*jenv)->ReleaseStringUTFChars(jenv, val, s);
        }
        (*jenv)->DeleteLocalRef(jenv, val);
    }
    snprintf(out_path, out_cap, "libglfw.so");
    void *h = dlopen(out_path, RTLD_NOW | RTLD_GLOBAL);
    if (h) snprintf(g_glfw_path, sizeof(g_glfw_path), "%s", out_path);
    return h;
}

// libglfw.so's glfwInit() calls android_notify_init(), which dereferences the
// JavaVM/global refs cached by GLFW_initialize(). Call that JNI entry point
// once after the game JVM is up so modern LWJGL 3 / GLFW versions do not crash
// with a null JavaVM dereference on the Render thread.
static void init_glfw_jni_bridge(JNIEnv *jenv) {
    prepare_mojoexec_egl(jenv);
    char glfw_path[4096];
    void *gh = open_game_glfw(jenv, glfw_path, sizeof(glfw_path));
    if (!gh) {
        LOGE("GLFW initialize skipped: libglfw.so unavailable (%s)", dlerror());
        return;
    }
    // Cache the real glfwPollEvents from THIS exact libglfw.so handle. dlsym on
    // a specific handle returns the symbol defined by that module, so this is
    // libglfw.so's implementation, not our interposed wrapper. Forwarding to it
    // drains the Android input queue each frame (MojoLauncher's behaviour).
    g_real_glfw_poll_events = (glfw_poll_events_fn) dlsym(gh, "glfwPollEvents");
    LOGI("GLFW real glfwPollEvents: %p (%s)", (void *) g_real_glfw_poll_events, glfw_path);
    typedef void (*glfw_init_fn)(JNIEnv *, jclass);
    glfw_init_fn init_fn = (glfw_init_fn) dlsym(gh, "Java_git_artdeell_dnbootstrap_glfw_GLFW_initialize");
    if (!init_fn) {
        LOGE("GLFW initialize skipped: JNI entry point missing");
        return;
    }
    jclass class_cls = (*jenv)->FindClass(jenv, "java/lang/Class");
    jclass loader_cls = (*jenv)->FindClass(jenv, "java/lang/ClassLoader");
    if (!class_cls || !loader_cls) {
        (*jenv)->ExceptionClear(jenv);
        return;
    }
    jmethodID get_system_loader = (*jenv)->GetStaticMethodID(jenv, loader_cls, "getSystemClassLoader", "()Ljava/lang/ClassLoader;");
    jmethodID for_name = (*jenv)->GetStaticMethodID(jenv, class_cls, "forName",
            "(Ljava/lang/String;ZLjava/lang/ClassLoader;)Ljava/lang/Class;");
    if (!get_system_loader || !for_name) return;
    jobject loader = (*jenv)->CallStaticObjectMethod(jenv, loader_cls, get_system_loader);
    jstring name = (*jenv)->NewStringUTF(jenv, "git.artdeell.dnbootstrap.glfw.GLFW");
    jclass glfw_cls = (jclass) (*jenv)->CallStaticObjectMethod(jenv, class_cls, for_name,
            name, JNI_TRUE, loader);
    if (!glfw_cls) {
        (*jenv)->ExceptionClear(jenv);
        LOGE("GLFW initialize skipped: bridge class not found on game classpath");
        return;
    }
    init_fn(jenv, glfw_cls);
    if ((*jenv)->ExceptionCheck(jenv)) (*jenv)->ExceptionClear(jenv);
    // Forward the SurfaceView's ANativeWindow* directly to THIS exact libglfw.so
    // instance using pure C (never pass an ART jobject into OpenJDK's JNIEnv).
    extern ANativeWindow *capri_egl_get_native_window(void);
    ANativeWindow *nw = capri_egl_get_native_window();
    if (nw) {
        typedef void (*set_nw_fn)(ANativeWindow *);
        set_nw_fn set_nw = (set_nw_fn) dlsym(gh, "capri_glfw_set_native_window");
        if (set_nw) {
            set_nw(nw);
            LOGI("Attached ANativeWindow %p to LWJGL3 libglfw.so (%s)", nw, glfw_path);
        } else {
            LOGE("capri_glfw_set_native_window missing in %s", glfw_path);
        }
    } else {
        LOGE("capri_egl_get_native_window() returned NULL");
    }
    // LWJGL 2 games (Minecraft 1.12.2 and older, e.g. the default 1.8.9) never
    // call glfwInit/glfwPollEvents: they read input through org.lwjgl.opengl.
    // AndroidDisplay instead. Routing input to this libglfw.so's queue would
    // silently drop every mouse move/click (and overflow the undrained queue),
    // so keep the GLFW hooks unset and let the JNI functions fall back to the
    // AndroidDisplay bridge.
    if (!g_is_lwjgl3) {
        LOGI("LWJGL2 game detected: using AndroidDisplay input bridge, not GLFW (%s)", glfw_path);
        return;
    }
    // Modern LWJGL3 / GLFW: forward the whole GLFW lifecycle to libglfw.so so the
    // game drives real GLFW exactly like MojoLauncher. dlsym on this module handle
    // returns libglfw.so's own definitions, bypassing our interposed wrappers.
    g_real_glfw_init = (glfw_init0_fn) dlsym(gh, "glfwInit");
    g_real_glfw_create_window = (glfw_create_window_fn) dlsym(gh, "glfwCreateWindow");
    g_real_glfw_make_context_current = (glfw_make_context_current_fn) dlsym(gh, "glfwMakeContextCurrent");
    g_real_glfw_swap_buffers = (glfw_swap_buffers_fn) dlsym(gh, "glfwSwapBuffers");
    LOGI("GLFW lifecycle hooks: init=%p create=%p makeCurrent=%p swap=%p",
            (void *) g_real_glfw_init, (void *) g_real_glfw_create_window,
            (void *) g_real_glfw_make_context_current, (void *) g_real_glfw_swap_buffers);
    // Cache direct pure-C input symbols on THIS exact LWJGL3 libglfw.so handle.
    g_glfw_send_mouse_pos = (glfw_mouse_pos_fn) dlsym(gh, "Java_git_artdeell_dnbootstrap_glfw_GLFW_sendMousePosition0__DD");
    g_glfw_send_mouse_pos_norm = (glfw_mouse_pos_norm_fn) dlsym(gh, "capri_glfw_send_mouse_pos_norm");
    g_glfw_send_mouse_delta = (glfw_mouse_delta_fn) dlsym(gh, "capri_glfw_send_mouse_delta");
    g_glfw_get_cursor_mode = (glfw_get_cursor_mode_fn) dlsym(gh, "capri_glfw_get_cursor_mode");
    g_glfw_send_mouse_btn = (glfw_mouse_btn_fn) dlsym(gh, "Java_git_artdeell_dnbootstrap_glfw_GLFW_sendMouseEvent");
    g_glfw_send_key = (glfw_key_fn) dlsym(gh, "Java_git_artdeell_dnbootstrap_glfw_GLFW_sendKeyEvent");
    LOGI("GLFW input hooks: pos=%p norm=%p btn=%p key=%p",
            (void *) g_glfw_send_mouse_pos, (void *) g_glfw_send_mouse_pos_norm,
            (void *) g_glfw_send_mouse_btn, (void *) g_glfw_send_key);
    fprintf(stderr, "[CapriGLFW] path=%s pos=%p norm=%p btn=%p key=%p\n",
            glfw_path, (void *) g_glfw_send_mouse_pos, (void *) g_glfw_send_mouse_pos_norm,
            (void *) g_glfw_send_mouse_btn, (void *) g_glfw_send_key);
    fflush(stderr);
    LOGI("GLFW JNI bridge initialized via %s", glfw_path);
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_inputKey(JNIEnv *env, jclass clazz, jint code, jboolean down) {
    (void) env;
    (void) clazz;
    if (g_glfw_send_key) {
        int gkey = lwjgl2_to_glfw_key(code);
        if (gkey != 0) {
            g_glfw_send_key(NULL, NULL, gkey, down ? 1 : 0, 0);
            return;
        }
    }
    JNIEnv *genv = attach_game_env();
    if (!genv || !g_input_class || !g_mid_key) return;
    (*genv)->CallStaticVoidMethod(genv, g_input_class, g_mid_key, code, down);
    if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_inputMouseMove(JNIEnv *env, jclass clazz, jint x, jint y) {
    (void) env;
    (void) clazz;
    if (g_glfw_send_mouse_pos_norm && x <= 10000 && y <= 10000) {
        // Fallback when raw pixel values are sent directly.
    }
    if (g_glfw_send_mouse_pos) {
        if (g_input_log_count < 16) {
            fprintf(stderr, "[CapriInput] move(%d,%d)\n", x, y);
            fflush(stderr);
            g_input_log_count++;
        }
        g_glfw_send_mouse_pos(NULL, NULL, (jdouble) x, (jdouble) y);
        return;
    }
    JNIEnv *genv = attach_game_env();
    if (!genv || !g_input_class || !g_mid_mouse_move) return;
    (*genv)->CallStaticVoidMethod(genv, g_input_class, g_mid_mouse_move, x, y);
    if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_inputMouseMoveNorm(JNIEnv *env, jclass clazz, jfloat nx, jfloat ny) {
    (void) env;
    (void) clazz;
    if (g_glfw_send_mouse_pos_norm) {
        if (g_input_log_count < 24) {
            fprintf(stderr, "[CapriInput] moveNorm(%.3f,%.3f)\n", (double) nx, (double) ny);
            fflush(stderr);
            g_input_log_count++;
        }
        g_glfw_send_mouse_pos_norm((double) nx, (double) ny);
        return;
    }
    if (g_glfw_send_mouse_pos) {
        g_glfw_send_mouse_pos(NULL, NULL, (jdouble) (nx * 1280.0f), (jdouble) (ny * 720.0f));
        return;
    }
    // LWJGL2 / AndroidDisplay path (e.g. Minecraft 1.8.9): scale the normalized
    // touch position back to display pixels so the tap lands on the exact GUI
    // element instead of being dropped by the (unused) GLFW queue.
    if (!g_input_class || !g_mid_mouse_move) return;
    int w = g_input_w > 0 ? g_input_w : 1280;
    int h = g_input_h > 0 ? g_input_h : 720;
    int px = (int) (nx * (float) w + 0.5f);
    int py = (int) (ny * (float) h + 0.5f);
    JNIEnv *genv = attach_game_env();
    if (!genv) return;
    (*genv)->CallStaticVoidMethod(genv, g_input_class, g_mid_mouse_move, px, py);
    if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_inputMouseDelta(JNIEnv *env, jclass clazz, jfloat dx, jfloat dy) {
    (void) env;
    (void) clazz;
    if (g_glfw_send_mouse_delta) {
        g_glfw_send_mouse_delta((double) dx, (double) dy);
        return;
    }
    // LWJGL2 / Minecraft 1.8.9: Mojo-style relative camera look through
    // AndroidDisplay.pollMouse() (mouseX - mouseLastX in grab mode).
    if (g_mid_mouse_delta) {
        JNIEnv *genv = attach_game_env();
        if (genv) {
            (*genv)->CallStaticVoidMethod(genv, g_input_class, g_mid_mouse_delta, dx, dy);
            if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
        }
    }
}

JNIEXPORT jboolean JNICALL
Java_com_capri_app_CapriJvm_isCursorGrabbed(JNIEnv *env, jclass clazz) {
    (void) env;
    (void) clazz;
    if (g_glfw_get_cursor_mode) {
        // GLFW_CURSOR_DISABLED == 0x00034003 == 212995
        return g_glfw_get_cursor_mode() == 212995 ? JNI_TRUE : JNI_FALSE;
    }
    if (g_mid_grabbed) {
        JNIEnv *genv = attach_game_env();
        if (genv) {
            jboolean grabbed = (*genv)->CallStaticBooleanMethod(genv, g_input_class, g_mid_grabbed);
            if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
            return grabbed;
        }
    }
    return JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_inputMouseButton(JNIEnv *env, jclass clazz, jint button, jboolean down) {
    (void) env;
    (void) clazz;
    if (g_glfw_send_mouse_btn) {
        if (g_input_log_count < 32) {
            fprintf(stderr, "[CapriInput] btn(%d,%d)\n", button, down ? 1 : 0);
            fflush(stderr);
            g_input_log_count++;
        }
        g_glfw_send_mouse_btn(NULL, NULL, button, down ? 1 : 0, 0);
        return;
    }
    JNIEnv *genv = attach_game_env();
    if (!genv || !g_input_class || !g_mid_mouse_button) return;
    (*genv)->CallStaticVoidMethod(genv, g_input_class, g_mid_mouse_button, button, down);
    if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_inputMouseScroll(JNIEnv *env, jclass clazz, jfloat horizontal, jfloat vertical) {
    (void) env;
    (void) clazz;
    if (!g_mid_mouse_scroll) return;
    JNIEnv *genv = attach_game_env();
    if (!genv) return;
    (*genv)->CallStaticVoidMethod(genv, g_input_class, g_mid_mouse_scroll,
                                  (jint) horizontal, (jint) vertical);
    if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_inputGrab(JNIEnv *env, jclass clazz, jboolean grab) {
    (void) env;
    (void) clazz;
    JNIEnv *genv = attach_game_env();
    if (!genv || !g_input_class || !g_mid_grab) return;
    (*genv)->CallStaticVoidMethod(genv, g_input_class, g_mid_grab, grab);
    if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_inputResize(JNIEnv *env, jclass clazz, jint w, jint h) {
    (void) env;
    (void) clazz;
    if (w > 0 && h > 0) {
        g_input_w = (int) w;
        g_input_h = (int) h;
    }
    JNIEnv *genv = attach_game_env();
    if (!genv || !g_input_class || !g_mid_resize) return;
    (*genv)->CallStaticVoidMethod(genv, g_input_class, g_mid_resize, w, h);
    if ((*genv)->ExceptionCheck(genv)) (*genv)->ExceptionClear(genv);
}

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

static void set_linker_path(const char *runtime_dir, const char *extra_lib_path) {
    const char *oldp = getenv("LD_LIBRARY_PATH");
    char path[8192];
    if (extra_lib_path && extra_lib_path[0] && oldp && oldp[0]) {
        snprintf(path, sizeof(path), "%s/lib:%s/lib/server:%s:%s", runtime_dir, runtime_dir, extra_lib_path, oldp);
    } else if (extra_lib_path && extra_lib_path[0]) {
        snprintf(path, sizeof(path), "%s/lib:%s/lib/server:%s", runtime_dir, runtime_dir, extra_lib_path);
    } else if (oldp && oldp[0]) {
        snprintf(path, sizeof(path), "%s/lib:%s/lib/server:%s", runtime_dir, runtime_dir, oldp);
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
        dlclose(libdl);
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

typedef struct { int read_fd; int file_fd; int diag_fd; } log_tee_ctx_t;

static void *log_pipe_thread(void *arg) {
    log_tee_ctx_t *ctx = (log_tee_ctx_t *) arg;
    FILE *f = fdopen(ctx->read_fd, "r");
    if (!f) { close(ctx->read_fd); if (ctx->file_fd >= 0) close(ctx->file_fd); if (ctx->diag_fd >= 0) close(ctx->diag_fd); free(ctx); return NULL; }
    char line[4096];
    while (fgets(line, sizeof(line), f)) {
        size_t n = strlen(line);
        while (n > 0 && (line[n - 1] == '\n' || line[n - 1] == '\r')) line[--n] = 0;
        if (n > 0) {
            __android_log_print(ANDROID_LOG_INFO, "CapriJvm", "jvm: %s", line);
            if (ctx->file_fd >= 0) {
                dprintf(ctx->file_fd, "%s\n", line);
                fsync(ctx->file_fd);
            }
            if (ctx->diag_fd >= 0) {
                dprintf(ctx->diag_fd, "%s\n", line);
                fsync(ctx->diag_fd);
            }
        }
    }
    fclose(f); // closes read_fd
    if (ctx->file_fd >= 0) close(ctx->file_fd);
    if (ctx->diag_fd >= 0) close(ctx->diag_fd);
    free(ctx);
    return NULL;
}

static void redirect_output_to_file(const char *work_dir) {
    char log_path[4096];
    snprintf(log_path, sizeof(log_path), "%s/jvm.log", work_dir);
    int file_fd = open(log_path, O_WRONLY | O_CREAT | O_APPEND, 0600);
    if (file_fd < 0) {
        LOGE("cannot open %s: %s", log_path, strerror(errno));
        return;
    }
    dprintf(file_fd, "\n=== capri jvm run ===\n");

    // Also write JVM output to Download/Capri/jvm-output.txt so it's accessible via adb pull.
    char diag_path[4096];
    snprintf(diag_path, sizeof(diag_path), "/storage/emulated/0/Download/Capri/jvm-output.txt");
    int diag_fd = open(diag_path, O_WRONLY | O_CREAT | O_TRUNC, 0644);
    if (diag_fd < 0) {
        LOGE("cannot open %s: %s", diag_path, strerror(errno));
        // Fallback to capri-diag/ with 0644 so adb pull can read the full JVM log.
        snprintf(diag_path, sizeof(diag_path), "/storage/emulated/0/Android/data/com.capri.app/files/capri-diag/jvm-output.txt");
        diag_fd = open(diag_path, O_WRONLY | O_CREAT | O_TRUNC, 0644);
        if (diag_fd >= 0) fchmod(diag_fd, 0644);
        if (diag_fd < 0) {
            LOGE("cannot open %s: %s", diag_path, strerror(errno));
            diag_fd = -1;
        } else {
            dprintf(diag_fd, "\n=== capri jvm run ===\n");
        }
    } else {
        dprintf(diag_fd, "\n=== capri jvm run ===\n");
    }

    int pipefd[2];
    if (pipe(pipefd) == 0) {
        dup2(pipefd[1], STDOUT_FILENO);
        dup2(pipefd[1], STDERR_FILENO);
        close(pipefd[1]);
        log_tee_ctx_t *ctx = (log_tee_ctx_t *) malloc(sizeof(log_tee_ctx_t));
        if (ctx) {
            ctx->read_fd = pipefd[0];
            ctx->file_fd = file_fd;
            ctx->diag_fd = diag_fd;
            pthread_t t;
            pthread_attr_t attr;
            pthread_attr_init(&attr);
            pthread_attr_setdetachstate(&attr, PTHREAD_CREATE_DETACHED);
            if (pthread_create(&t, &attr, log_pipe_thread, ctx) == 0) {
                pthread_attr_destroy(&attr);
                return;
            }
            pthread_attr_destroy(&attr);
            free(ctx);
        }
        // thread create failed: fall back to file-only
        close(pipefd[0]);
        dup2(file_fd, STDOUT_FILENO);
        dup2(file_fd, STDERR_FILENO);
        if (file_fd > STDERR_FILENO) close(file_fd);
        if (diag_fd >= 0) close(diag_fd);
        return;
    }

    // pipe failed: file-only
    dup2(file_fd, STDOUT_FILENO);
    dup2(file_fd, STDERR_FILENO);
    if (file_fd > STDERR_FILENO) close(file_fd);
    if (diag_fd >= 0) close(diag_fd);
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

// The game shares Capri's process, so when HotSpot exits (Minecraft calls
// System.exit after a crash report or on quit) or aborts, the whole app goes
// with it. These hooks (the same "exit"/"abort" JavaVMOptions Mojo's launcher
// registers) record why in last-launch-status.json before the process ends, so
// Capri Craft can show the reason when it reopens instead of dying silently.
static char *g_work_dir = NULL;

static void write_launch_status(const char *stage, const char *message, const char *error) {
    if (!g_work_dir) return;
    char path[4096];
    snprintf(path, sizeof(path), "%s/last-launch-status.json", g_work_dir);
    FILE *f = fopen(path, "wb");
    if (!f) return;
    fprintf(f, "{\"stage\":\"%s\",\"message\":\"%s\",\"error\":\"%s\"}", stage, message, error);
    fflush(f);
    fsync(fileno(f));
    fclose(f);
}

__attribute__((noreturn)) static void capri_vm_exit(jint code) {
    LOGI("JVM exit hook called, code=%d", (int) code);
    if (code == 0) {
        write_launch_status("closed", "Minecraft closed", "");
    } else {
        char msg[320];
        snprintf(msg, sizeof(msg),
                "Minecraft exited (%d). The game stopped itself (crash report or System.exit); see jvm.log and hs_err logs in files/engine.",
                (int) code);
        write_launch_status("error", msg, msg);
    }
    usleep(300000); // let the jvm.log tee thread flush the last lines
    _exit(code == 0 ? 0 : 1);
}

__attribute__((noreturn)) static void capri_vm_abort(void) {
    LOGE("JVM abort hook called");
    const char *msg = "Minecraft crashed (JVM abort). See jvm.log and hs_err logs in files/engine.";
    write_launch_status("error", msg, msg);
    usleep(300000);
    _exit(134);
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
    write_diag_file("NATIVE_ENTRY", "Entering CapriJvm.launch");
    // Install a crash handler so native SIGSEGV/SIGABRT inside Minecraft's own
    // code leaves a diagnostic marker before the process dies.
    signal(SIGSEGV, crash_handler);
    signal(SIGABRT, crash_handler);
    signal(SIGBUS, crash_handler);
    setenv("JAVA_HOME", runtime_dir, 1);
    setenv("HOME", work_dir, 1);
    // GL4ES configuration: translate OpenGL calls to GLES2 (Mojo-compatible).
    setenv("LIBGL_ES", "2", 1);
    setenv("LIBGL_GL", "21", 1);
    setenv("LIBGL_EGL", "libEGL.so", 1);
    setenv("LIBGL_GLES", "libGLESv2.so", 1);
    setenv("LIBGL_NOERROR", "1", 1);
    setenv("LIBGL_NOBANNER", "1", 1);
    setenv("force_glsl_extensions_warn", "true", 1);
    setenv("allow_higher_compat_version", "true", 1);
    setenv("allow_glsl_extension_directive_midshader", "true", 1);
    // Keep JVM signal chaining compatible with Android/WebView in-process.
    setenv("JAVA_TOOL_OPTIONS", "-Xrs", 0);
    char tmpdir[4096];
    snprintf(tmpdir, sizeof(tmpdir), "%s/tmp", work_dir);
    mkdir(tmpdir, 0755);
    setenv("TMPDIR", tmpdir, 1);
    setenv("JAVA_TMPDIR", tmpdir, 1);
    // native lib dirs added to linker path after JVM arg parsing below

    if (chdir(work_dir) != 0) {
        LOGE("chdir(%s) failed: %s", work_dir, strerror(errno));
    }

    // Log any error output left behind by a previous attempt.
    log_pending_output(work_dir);

    int jvm_argc = 0;
    char **jvm_argv = to_c_strings(env, j_jvm_args, &jvm_argc);
    if (!jvm_argv) {
        LOGE("out of memory preparing JVM options");
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return -5;
    }
    write_diag_file("NATIVE_ARGS", "JVM args converted to C strings");
    // Modern LWJGL 3 / GLFW games (e.g. Minecraft 26.2 Blaze3D) require OpenGL 3.3
    // entry points such as glGenSamplers, which live in GLES 3.0 (libGLESv3.so).
    for (int i = 0; i < jvm_argc; i++) {
        if (strncmp(jvm_argv[i], "-Dorg.lwjgl.glfw.libname=", 25) == 0) {
            g_is_lwjgl3 = 1;
            setenv("LIBGL_ES", "3", 1);
            setenv("LIBGL_GLES", "libGLESv3.so", 1);
            setenv("LIBGL_GL", "33", 1);
            setenv("LIBGL_LOGSHADERERROR", "1", 1);
            setenv("LIBGL_SILENTSTUB", "1", 1);
            // MobileGlues configuration directory (writable app storage).
            char mg_dir[4096];
            snprintf(mg_dir, sizeof(mg_dir), "%s/mobileglues", work_dir);
            mkdir(mg_dir, 0755);
            setenv("MG_DIR_PATH", mg_dir, 1);
            LOGI("LWJGL3 detected: MobileGlues/GLES3 configured (MG_DIR_PATH=%s)", mg_dir);
            break;
        }
    }

    // Update linker path and preload libc++_shared.so BEFORE loading libjvm.so
    // (Android OpenJDK 25's libjvm.so links against libc++_shared.so).
    {
        const char *extra_ld = NULL;
        for (int i = 0; i < jvm_argc; i++) {
            if (strncmp(jvm_argv[i], "-Djava.library.path=", 20) == 0) { extra_ld = jvm_argv[i] + 20; break; }
        }
        if (!extra_ld) for (int i = 0; i < jvm_argc; i++) {
            if (strncmp(jvm_argv[i], "-Dorg.lwjgl.librarypath=", 24) == 0) { extra_ld = jvm_argv[i] + 24; break; }
        }
        set_linker_path(runtime_dir, extra_ld);
        if (extra_ld && extra_ld[0]) {
            const char *end = strchr(extra_ld, ':');
            size_t dir_len = end ? (size_t) (end - extra_ld) : strlen(extra_ld);
            char libcxx_path[4096];
            if (dir_len < sizeof(libcxx_path) - 32) {
                snprintf(libcxx_path, sizeof(libcxx_path), "%.*s/libc++_shared.so", (int) dir_len, extra_ld);
                void *libcxx = dlopen(libcxx_path, RTLD_NOW | RTLD_GLOBAL);
                if (libcxx) LOGI("preloaded Android C++ runtime %s", libcxx_path);
                else LOGE("cannot preload Android C++ runtime %s: %s", libcxx_path, dlerror());
            }
        }
    }

    // Preload the runtime libraries by absolute path. This avoids relying on
    // the linker namespace finding Capri's private files directory by soname.
    // libjsig must be loaded before libjvm so OpenJDK can chain signals with
    // Android's runtime (both live in this process).
    preload(runtime_dir, "lib/libjsig.so");
    preload(runtime_dir, "lib/server/libjsig.so");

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
        free_c_strings(jvm_argv, jvm_argc);
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return -3;
    }
    write_diag_file("NATIVE_DLOPEN", "libjvm.so loaded via dlopen");
    JNI_CreateJavaVM_func *create_vm =
            (JNI_CreateJavaVM_func *) dlsym(libjvm, "JNI_CreateJavaVM");
    if (!create_vm) {
        LOGE("JNI_CreateJavaVM missing from %s", jvm_path);
        free_c_strings(jvm_argv, jvm_argc);
        (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
        (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
        (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
        return -4;
    }

    const char *classpath = NULL;
    for (int i = 0; i < jvm_argc; i++) {
        if (strncmp(jvm_argv[i], "-Djava.class.path=", 18) == 0) classpath = jvm_argv[i] + 18;
    }
    JavaVMOption *options = NULL;
    int option_count = 0;
    if (!g_jvm) {
        options = (JavaVMOption *) calloc((size_t) jvm_argc + 4, sizeof(JavaVMOption));
        if (!options) {
            LOGE("out of memory allocating JVM option table (%d arguments)", jvm_argc);
            free_c_strings(jvm_argv, jvm_argc);
            (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
            (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
            (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
            return -5;
        }
        for (int i = 0; i < jvm_argc; i++) {
            if (jvm_argv[i][0] != '-') continue;
            // The classpath is always supplied through -Djava.class.path.
            if (strcmp(jvm_argv[i], "-cp") == 0 || strcmp(jvm_argv[i], "-classpath") == 0) {
                i++;
                continue;
            }
            // Drop JVM options this Android OpenJDK build does not recognize.
            // Minecraft 26.2's manifest injects --sun-misc-unsafe-memory-access=allow
            // which HotSpot rejects as unrecognized (fatal when ignoreUnrecognized=false).
            if (strncmp(jvm_argv[i], "--sun-misc-unsafe-memory-access=", 32) == 0
                    || strncmp(jvm_argv[i], "--enable-native-access=", 23) == 0) {
                LOGI("dropping unsupported JVM option: %s", jvm_argv[i]);
                continue;
            }
            options[option_count].optionString = jvm_argv[i];
            options[option_count].extraInfo = NULL;
            LOGI("jvm option: %s", jvm_argv[i]);
            option_count++;
        }
        // jvm_argc + 4 slots were allocated: room for the two hook options.
        options[option_count].optionString = "exit";
        options[option_count].extraInfo = (void *) capri_vm_exit;
        option_count++;
        options[option_count].optionString = "abort";
        options[option_count].extraInfo = (void *) capri_vm_abort;
        option_count++;
        // LWJGL3 on Android: enable debug output so jvm-output.txt captures
        // GLFW/GL4ES/OpenAL initialization errors if the SurfaceView bridge
        // still crashes.
        options[option_count].optionString = "-Dorg.lwjgl.util.Debug=true";
        options[option_count].extraInfo = NULL;
        option_count++;
    }

    JNIEnv *jenv = NULL;
    JavaVM *jvm = g_jvm;
    int attached_existing = 0;
    if (g_jvm) {
        if (!classpath || !g_classpath || strcmp(classpath, g_classpath) != 0) {
            LOGE("existing JVM classpath differs; close and reopen Capri before switching Minecraft versions");
            free_c_strings(jvm_argv, jvm_argc);
            (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
            (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
            (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
            return -7;
        }
        jint env_rc = (*g_jvm)->GetEnv(g_jvm, (void **) &jenv, JNI_VERSION_1_6);
        if (env_rc == JNI_EDETACHED && (*g_jvm)->AttachCurrentThread(g_jvm, &jenv, NULL) == JNI_OK) {
            attached_existing = 1;
        } else if (env_rc != JNI_OK || !jenv) {
            LOGE("cannot attach launch thread to existing Minecraft JVM (rc=%d)", env_rc);
            free_c_strings(jvm_argv, jvm_argc);
            (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
            (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
            (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
            return -8;
        }
        LOGI("reusing existing JVM for the installed Minecraft classpath");
    } else {
        redirect_output_to_file(work_dir);
        if (!g_work_dir) g_work_dir = strdup(work_dir);
        JavaVMInitArgs vm_args;
        memset(&vm_args, 0, sizeof(vm_args));
        vm_args.version = JNI_VERSION_1_6;
        vm_args.nOptions = option_count;
        vm_args.options = options;
        vm_args.ignoreUnrecognized = JNI_FALSE;
        jint rc = create_vm(&jvm, (void **) &jenv, &vm_args);
        LOGI("JNI_CreateJavaVM returned %d", (int) rc);
        write_diag_file("NATIVE_JVM_CREATE", rc == JNI_OK ? "JVM created successfully" : "JVM creation failed");
        if (rc != JNI_OK || !jenv) {
            log_output_file(work_dir, "create");
            // Some Android OpenJDK builds reject newer HotSpot flags or cannot
            // reserve the requested heap under memory pressure (JNI_ERR = -1).
            // Retry once with unsupported options ignored and a smaller heap;
            // the original failure stays in jvm.log for diagnosis.
            LOGE("first JNI_CreateJavaVM failed (rc=%d); retrying with compatible JVM options", (int) rc);
            vm_args.ignoreUnrecognized = JNI_TRUE;
            vm_args.nOptions = 0;
            for (int i = 0; i < option_count; i++) {
                char *opt = options[i].optionString;
                if (strncmp(opt, "-Xmx", 4) == 0) {
                    options[vm_args.nOptions].optionString = "-Xmx512m";
                } else if (strncmp(opt, "--sun-misc-unsafe-memory-access=", 32) == 0
                        || strncmp(opt, "--enable-native-access=", 23) == 0) {
                    continue;
                } else {
                    options[vm_args.nOptions].optionString = opt;
                }
                options[vm_args.nOptions].extraInfo = NULL;
                vm_args.nOptions++;
            }
            jenv = NULL;
            jvm = NULL;
            jint retry = create_vm(&jvm, (void **) &jenv, &vm_args);
            LOGI("JNI_CreateJavaVM retry returned %d", (int) retry);
            rc = retry;
            if (rc != JNI_OK || !jenv) {
                log_output_file(work_dir, "create-retry");
                free(options);
                free_c_strings(jvm_argv, jvm_argc);
                (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
                (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
                (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
                return rc == JNI_OK ? -6 : rc;
            }
        }
        g_jvm = jvm;
        g_classpath = strdup(classpath ? classpath : "");
        cache_input_bridge(jenv);
        init_glfw_jni_bridge(jenv);
        write_diag_file("NATIVE_BRIDGE", "JNI input and GLFW bridges initialized");
    }

    // Call main(String[]) on the requested class.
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
    write_diag_file("NATIVE_FINDCLASS", "About to resolve main class via FindClass");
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
        if (attached_existing) (*jvm)->DetachCurrentThread(jvm);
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
        if (attached_existing) (*jvm)->DetachCurrentThread(jvm);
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
    write_diag_file("NATIVE_INVOKE", "About to invoke Minecraft main()");
    // Make libcaprijvm.so's glfw* wrappers globally visible so the dynamic
    // linker uses them instead of libglfw.so's versions when LWJGL loads
    // libglfw.so. This prevents Minecraft's LWJGL3 from calling glfwCreateWindow
    // which would conflict with Capri's existing SurfaceView on Android.
    make_symbols_global();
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
    if (attached_existing) (*jvm)->DetachCurrentThread(jvm);
    (*env)->ReleaseStringUTFChars(env, j_runtime_dir, runtime_dir);
    (*env)->ReleaseStringUTFChars(env, j_work_dir, work_dir);
    (*env)->ReleaseStringUTFChars(env, j_main_class, main_class);
    return exit_code;
}

