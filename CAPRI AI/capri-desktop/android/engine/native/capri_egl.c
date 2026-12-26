// Native EGL surface + input bridge for Capri's own Minecraft engine.
//
// Capri creates the EGL context for the game surface on the Android side and
// hands it to the embedded OpenJDK JVM's patched LWJGL2 layer (which calls the
// nMakeCurrent/nSwapBuffers/nIsCurrent natives below). Both runtimes live in
// the same process, so one set of EGL handles is shared.
#include <jni.h>
#include <android/log.h>
#include <android/native_window.h>
#include <android/native_window_jni.h>
#include <EGL/egl.h>
#include <pthread.h>
#include <stdio.h>
#include <string.h>
#include <dlfcn.h>
#include <stdlib.h>
#include <setjmp.h>
#include <signal.h>

#define TAG "CapriEgl"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, TAG, __VA_ARGS__)

static pthread_mutex_t g_lock = PTHREAD_MUTEX_INITIALIZER;
static EGLDisplay g_display = EGL_NO_DISPLAY;
static EGLSurface g_surface = EGL_NO_SURFACE;
static EGLContext g_context = EGL_NO_CONTEXT;
static EGLConfig g_config = NULL;
static ANativeWindow *g_window = NULL;
static int g_width = 0;
static int g_height = 0;
static pthread_mutex_t g_activity_lock = PTHREAD_MUTEX_INITIALIZER;
static jobject g_game_activity = NULL;
static jobject g_jsurface = NULL;
static JavaVM *g_java_vm = NULL;
static jmethodID g_first_frame_method = NULL;
static int g_first_frame_notified = 0;

jobject capri_egl_get_jsurface(void) { return g_jsurface; }

// Safe to call from any native thread (including Mojo's libglfw.so swapBuffersEGL).
// Hides CapriGameActivity's "Launching 95%" overlay once Minecraft presents its first frame.
__attribute__((visibility("default")))
void capri_notify_first_frame(void) {
    if (g_first_frame_notified) return;
    g_first_frame_notified = 1;
    pthread_mutex_lock(&g_activity_lock);
    JavaVM *vm = g_java_vm;
    jobject act = g_game_activity;
    jmethodID mid = g_first_frame_method;
    pthread_mutex_unlock(&g_activity_lock);
    if (!vm || !act || !mid) return;
    JNIEnv *env = NULL;
    int attached = 0;
    if ((*vm)->GetEnv(vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK || !env) {
        if ((*vm)->AttachCurrentThread(vm, &env, NULL) != JNI_OK || !env) return;
        attached = 1;
    }
    (*env)->CallVoidMethod(env, act, mid);
    if ((*env)->ExceptionCheck(env)) (*env)->ExceptionClear(env);
    if (attached) (*vm)->DetachCurrentThread(vm);
    LOGI("First frame presented -> hid loading overlay");
}

int capri_egl_width(void) { return g_width; }
int capri_egl_height(void) { return g_height; }
ANativeWindow *capri_egl_get_native_window(void) { return g_window; }

extern const char *capri_glfw_path(void);

static void capri_get_main_fb_size(int *w, int *h) {
    if (w) *w = g_width > 0 ? g_width : 1280;
    if (h) *h = g_height > 0 ? g_height : 720;
}

static void ensure_gl4es_initialized(void) {
    static int done = 0;
    if (done) return;
    // Skip GL4ES initialization when MobileGlues is loaded.
    void *mg = dlopen("libmobileglues.so", RTLD_NOW | RTLD_NOLOAD);
    if (!mg) mg = dlopen("libmobileglues.so", RTLD_NOW | RTLD_GLOBAL);
    if (mg) {
        LOGI("MobileGlues detected; skipping GL4ES init");
        done = 1;
        return;
    }
    void *h = dlopen("libglshim.so", RTLD_NOW | RTLD_NOLOAD);
    if (!h) h = dlopen("libglshim.so", RTLD_NOW | RTLD_GLOBAL);
    if (!h) h = dlopen("libgl4es_114.so", RTLD_NOW | RTLD_NOLOAD);
    if (!h) h = dlopen("libgl4es_114.so", RTLD_NOW | RTLD_GLOBAL);
    if (!h) {
        LOGE("gl4es/glshim not available for init: %s", dlerror());
        return;
    }
    void (*initialize_gl4es)(void) = (void (*)(void)) dlsym(h, "initialize_gl4es");
    if (initialize_gl4es) initialize_gl4es();
    void (*gl_init)(void) = (void (*)(void)) dlsym(h, "gl_init");
    if (gl_init) {
        gl_init();
        LOGI("gl4es gl_init() called");
    } else {
        LOGE("gl4es gl_init symbol missing");
    }
    typedef void (*setmain_t)(void (*)(int*, int*));
    setmain_t setmain = (setmain_t) dlsym(h, "set_getmainfbsize");
    if (setmain) setmain(capri_get_main_fb_size);
    done = 1;
}

static void *get_glfw_handle(void) {
    static void *gh = NULL;
    if (!gh) {
        const char *game_path = capri_glfw_path();
        if (game_path && game_path[0]) gh = dlopen(game_path, RTLD_NOW | RTLD_GLOBAL);
        if (!gh) gh = dlopen("libglfw.so", RTLD_NOW | RTLD_GLOBAL);
        if (!gh) LOGE("glfw surface callback: libglfw.so unavailable (%s)", dlerror());
    }
    return gh;
}

static void forward_glfw_surface_created(JNIEnv *env, jclass clazz, jobject jsurface) {
    void *gh = get_glfw_handle();
    if (!gh) return;
    typedef void (*fn_t)(JNIEnv *, jclass, jobject);
    fn_t fn = (fn_t) dlsym(gh, "Java_git_artdeell_dnbootstrap_glfw_GLFW_nativeSurfaceCreated");
    if (fn) fn(env, clazz, jsurface);
}

static void forward_glfw_surface_updated(JNIEnv *env, jclass clazz) {
    void *gh = get_glfw_handle();
    if (!gh) return;
    typedef void (*fn_t)(JNIEnv *, jclass);
    fn_t fn = (fn_t) dlsym(gh, "Java_git_artdeell_dnbootstrap_glfw_GLFW_nativeSurfaceUpdated");
    if (fn) fn(env, clazz);
}

static void forward_glfw_surface_destroyed(JNIEnv *env, jclass clazz) {
    void *gh = get_glfw_handle();
    if (!gh) return;
    typedef void (*fn_t)(JNIEnv *, jclass);
    fn_t fn = (fn_t) dlsym(gh, "Java_git_artdeell_dnbootstrap_glfw_GLFW_nativeSurfaceDestroyed");
    if (fn) fn(env, clazz);
}

static int choose_config(void) {
    EGLint num = 0;
    EGLint full[] = {
            EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
            EGL_SURFACE_TYPE, EGL_WINDOW_BIT,
            EGL_RED_SIZE, 8,
            EGL_GREEN_SIZE, 8,
            EGL_BLUE_SIZE, 8,
            EGL_ALPHA_SIZE, 8,
            EGL_DEPTH_SIZE, 24,
            EGL_STENCIL_SIZE, 8,
            EGL_NONE
    };
    if (eglChooseConfig(g_display, full, &g_config, 1, &num) && num >= 1) return 1;
    EGLint simple[] = {
            EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
            EGL_SURFACE_TYPE, EGL_WINDOW_BIT,
            EGL_RED_SIZE, 8,
            EGL_GREEN_SIZE, 8,
            EGL_BLUE_SIZE, 8,
            EGL_DEPTH_SIZE, 16,
            EGL_NONE
    };
    if (eglChooseConfig(g_display, simple, &g_config, 1, &num) && num >= 1) return 1;
    EGLint minimal[] = {
            EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
            EGL_SURFACE_TYPE, EGL_WINDOW_BIT,
            EGL_NONE
    };
    return eglChooseConfig(g_display, minimal, &g_config, 1, &num) && num >= 1;
}

static void destroy_locked(void) {
    if (g_display != EGL_NO_DISPLAY) {
        eglMakeCurrent(g_display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
        if (g_surface != EGL_NO_SURFACE) eglDestroySurface(g_display, g_surface);
        if (g_context != EGL_NO_CONTEXT) eglDestroyContext(g_display, g_context);
        eglTerminate(g_display);
    }
    g_display = EGL_NO_DISPLAY;
    g_surface = EGL_NO_SURFACE;
    g_context = EGL_NO_CONTEXT;
    g_config = NULL;
    if (g_window) {
        ANativeWindow_release(g_window);
        g_window = NULL;
    }
}

JNIEXPORT jint JNICALL
Java_com_capri_app_CapriJvm_surfaceCreated(JNIEnv *env, jclass clazz, jobject jsurface, jint w, jint h) {
    (void) clazz;
    if (!jsurface) return -1;
    pthread_mutex_lock(&g_lock);
    destroy_locked();
    g_window = ANativeWindow_fromSurface(env, jsurface);
    if (!g_window) {
        LOGE("ANativeWindow_fromSurface failed");
        pthread_mutex_unlock(&g_lock);
        return -2;
    }
    g_width = w;
    g_height = h;
    g_first_frame_notified = 0;
    if (g_jsurface) { (*env)->DeleteGlobalRef(env, g_jsurface); g_jsurface = NULL; }
    g_jsurface = (*env)->NewGlobalRef(env, jsurface);
    if (w > 0 && h > 0) ANativeWindow_setBuffersGeometry(g_window, w, h, 0);
    // When MobileGlues is present (LWJGL 3 / MC 1.13+), Mojo's libglfw.so creates
    // the real EGLDisplay/EGLContext/EGLSurface on this ANativeWindow. Do NOT
    // claim the ANativeWindow with a second eglCreateWindowSurface() here — Android
    // allows only one BufferQueue producer per Surface!
    void *mg = dlopen("libmobileglues.so", RTLD_NOW | RTLD_NOLOAD);
    if (!mg) mg = dlopen("libmobileglues.so", RTLD_NOW | RTLD_GLOBAL);
    if (mg) {
        forward_glfw_surface_created(env, clazz, jsurface);
        pthread_mutex_unlock(&g_lock);
        LOGI("Surface handed exclusively to Mojo/MobileGlues %dx%d", w, h);
        return 0;
    }
    g_display = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    if (g_display == EGL_NO_DISPLAY || !eglInitialize(g_display, NULL, NULL)) {
        LOGE("eglInitialize failed");
        destroy_locked();
        pthread_mutex_unlock(&g_lock);
        return -3;
    }
    if (!choose_config()) {
        LOGE("eglChooseConfig failed");
        destroy_locked();
        pthread_mutex_unlock(&g_lock);
        return -4;
    }
    EGLint ctxattr[] = { EGL_CONTEXT_CLIENT_VERSION, 2, EGL_NONE };
    g_context = eglCreateContext(g_display, g_config, EGL_NO_CONTEXT, ctxattr);
    if (g_context == EGL_NO_CONTEXT) {
        LOGE("eglCreateContext failed (0x%x)", eglGetError());
        destroy_locked();
        pthread_mutex_unlock(&g_lock);
        return -5;
    }
    EGLint surfattr[] = { EGL_NONE };
    g_surface = eglCreateWindowSurface(g_display, g_config, g_window, surfattr);
    if (g_surface == EGL_NO_SURFACE) {
        LOGE("eglCreateWindowSurface failed (0x%x)", eglGetError());
        destroy_locked();
        pthread_mutex_unlock(&g_lock);
        return -6;
    }
    forward_glfw_surface_created(env, clazz, jsurface);
    // The game thread makes the context current when LWJGL starts.
    eglMakeCurrent(g_display, g_surface, g_surface, g_context);
    eglMakeCurrent(g_display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
    pthread_mutex_unlock(&g_lock);
    LOGI("EGL surface ready %dx%d", w, h);
    return 0;
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_setGameActivity(JNIEnv *env, jclass clazz, jobject activity) {
    (void) clazz;
    pthread_mutex_lock(&g_activity_lock);
    (*env)->GetJavaVM(env, &g_java_vm);
    if (g_game_activity) (*env)->DeleteGlobalRef(env, g_game_activity);
    g_game_activity = activity ? (*env)->NewGlobalRef(env, activity) : NULL;
    g_first_frame_method = NULL;
    if (g_game_activity) {
        jclass cls = (*env)->GetObjectClass(env, activity);
        if (cls) {
            g_first_frame_method = (*env)->GetMethodID(env, cls, "onMinecraftFirstFrame", "()V");
            if ((*env)->ExceptionCheck(env)) (*env)->ExceptionClear(env);
            (*env)->DeleteLocalRef(env, cls);
        }
    }
    pthread_mutex_unlock(&g_activity_lock);
}

JNIEXPORT jint JNICALL
Java_com_capri_app_CapriJvm_surfaceChanged(JNIEnv *env, jclass clazz, jint w, jint h) {
    pthread_mutex_lock(&g_lock);
    g_width = w;
    g_height = h;
    if (g_window && w > 0 && h > 0) ANativeWindow_setBuffersGeometry(g_window, w, h, 0);
    forward_glfw_surface_updated(env, clazz);
    pthread_mutex_unlock(&g_lock);
    return 0;
}

JNIEXPORT void JNICALL
Java_com_capri_app_CapriJvm_surfaceDestroyed(JNIEnv *env, jclass clazz) {
    pthread_mutex_lock(&g_lock);
    forward_glfw_surface_destroyed(env, clazz);
    destroy_locked();
    if (g_jsurface) { (*env)->DeleteGlobalRef(env, g_jsurface); g_jsurface = NULL; }
    pthread_mutex_unlock(&g_lock);
    pthread_mutex_lock(&g_activity_lock);
    (*env)->GetJavaVM(env, &g_java_vm);
    if (g_game_activity) (*env)->DeleteGlobalRef(env, g_game_activity);
    g_game_activity = NULL;
    g_first_frame_method = NULL;
    pthread_mutex_unlock(&g_activity_lock);
}

JNIEXPORT jint JNICALL
Java_com_capri_app_CapriJvm_eglWidth(JNIEnv *env, jclass clazz) {
    (void) env;
    (void) clazz;
    return g_width;
}

JNIEXPORT jint JNICALL
Java_com_capri_app_CapriJvm_eglHeight(JNIEnv *env, jclass clazz) {
    (void) env;
    (void) clazz;
    return g_height;
}

// ---- LWJGL2 AndroidContextImplementation natives ----

JNIEXPORT void JNICALL
Java_org_lwjgl_opengl_AndroidContextImplementation_nMakeCurrent(JNIEnv *env, jclass clazz, jboolean current) {
    (void) env;
    (void) clazz;
    if (g_display == EGL_NO_DISPLAY) return;
    if (current) {
        if (eglMakeCurrent(g_display, g_surface, g_surface, g_context) == EGL_FALSE) {
            LOGE("eglMakeCurrent(true) failed: 0x%x", eglGetError());
        } else {
            // GL4ES keeps GL state in a global; initialize it once the real EGL
            // context is current on the game thread.
            ensure_gl4es_initialized();
        }
    } else {
        eglMakeCurrent(g_display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
    }
}

static void (*g_glFinishFn)(void) = NULL;
static void (*g_glFlushFn)(void) = NULL;
static sigjmp_buf g_swap_jmp;
static volatile sig_atomic_t g_swap_guard = 0;
static volatile int g_swap_disabled = -1;

static void capri_swap_sigsegv(int sig) {
    (void) sig;
    if (g_swap_guard) {
        g_swap_guard = 0;
        siglongjmp(g_swap_jmp, 1);
    }
    // Not our guarded swap: restore default and re-raise.
    signal(sig, SIG_DFL);
    raise(sig);
}

static void capri_gl_finish(void) {
    void *h = NULL;
    if (!g_glFinishFn || !g_glFlushFn) {
        h = dlopen("libglshim.so", RTLD_NOW | RTLD_NOLOAD);
        if (!h) h = dlopen("libglshim.so", RTLD_NOW | RTLD_GLOBAL);
    }
    if (!g_glFinishFn && h) g_glFinishFn = (void (*)(void)) dlsym(h, "glFinish");
    if (!g_glFlushFn && h) g_glFlushFn = (void (*)(void)) dlsym(h, "glFlush");
    if (g_glFinishFn) g_glFinishFn();
    else if (g_glFlushFn) g_glFlushFn();
}

JNIEXPORT void JNICALL
Java_org_lwjgl_opengl_AndroidContextImplementation_nSwapBuffers(JNIEnv *env, jclass clazz) {
    (void) env;
    (void) clazz;
    if (g_display == EGL_NO_DISPLAY || g_surface == EGL_NO_SURFACE) return;
    if (g_swap_disabled < 0) {
        // Always present rendered frames. If an emulator driver crashes during
        // swap, the guarded path below disables future swaps as a last resort.
        g_swap_disabled = 0;
        LOGI("swap policy: enabled with guarded emulator fallback");
    }
    if (g_swap_disabled) {
        capri_gl_finish();
        return;
    }
    // Emulator EGL's swap path can crash inside native sync creation on some
    // x86_64 images. Guard swap so a bad driver doesn't kill the whole process.
    struct sigaction sa, oldsa;
    memset(&sa, 0, sizeof(sa));
    sa.sa_handler = capri_swap_sigsegv;
    sigemptyset(&sa.sa_mask);
    sa.sa_flags = 0;
    sigaction(SIGSEGV, &sa, &oldsa);
    capri_gl_finish();
    if (sigsetjmp(g_swap_jmp, 1) == 0) {
        g_swap_guard = 1;
        if (!eglSwapBuffers(g_display, g_surface)) {
            EGLint err = eglGetError();
            LOGE("eglSwapBuffers failed: 0x%x", err);
            if (err == EGL_BAD_SURFACE || err == EGL_CONTEXT_LOST || err == EGL_BAD_CONTEXT) {
                if (g_context != EGL_NO_CONTEXT) {
                    eglMakeCurrent(g_display, g_surface, g_surface, g_context);
                }
            }
        } else if (!g_first_frame_notified) {
            g_first_frame_notified = 1;
            pthread_mutex_lock(&g_activity_lock);
            if (g_game_activity && g_first_frame_method) {
                (*env)->CallVoidMethod(env, g_game_activity, g_first_frame_method);
                if ((*env)->ExceptionCheck(env)) (*env)->ExceptionClear(env);
            }
            pthread_mutex_unlock(&g_activity_lock);
        }
        g_swap_guard = 0;
    } else {
        g_swap_guard = 0;
        g_swap_disabled = 1;
        LOGE("eglSwapBuffers crashed; disabling swaps (emulator EGL workaround)");
        if (g_display != EGL_NO_DISPLAY && g_context != EGL_NO_CONTEXT && g_surface != EGL_NO_SURFACE) {
            eglMakeCurrent(g_display, g_surface, g_surface, g_context);
        }
    }
    sigaction(SIGSEGV, &oldsa, NULL);
}

JNIEXPORT jboolean JNICALL
Java_org_lwjgl_opengl_AndroidContextImplementation_nIsCurrent(JNIEnv *env, jclass clazz) {
    (void) env;
    (void) clazz;
    return (g_display != EGL_NO_DISPLAY && eglGetCurrentContext() == g_context) ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_org_lwjgl_opengl_AndroidContextImplementation_nSetSwapInterval(JNIEnv *env, jclass clazz, jint interval) {
    (void) env;
    (void) clazz;
    if (g_display != EGL_NO_DISPLAY && g_surface != EGL_NO_SURFACE) {
        eglSwapInterval(g_display, interval);
    }
}

// Expose Capri's existing ANativeWindow so the LWJGL3/GLFW wrapper in
// capri_jvm.c can make glfwCreateWindow return Capri's SurfaceView surface
// instead of creating a conflicting native window on Android.
JNIEXPORT ANativeWindow *JNICALL
Java_com_capri_app_CapriJvm_nGetNativeWindow(JNIEnv *env, jclass clazz) {
    (void) env;
    (void) clazz;
    return g_window;
}
