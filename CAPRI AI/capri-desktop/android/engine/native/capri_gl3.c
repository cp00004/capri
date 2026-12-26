// Lightweight OpenGL 3.3 shim wrapper for CapriCraft Android (LWJGL 3 / MC 26.2).
//
// libglshim.so exports 141 GL functions only as `gl4es_gl*` (missing unprefixed
// `glGenSamplers`, `glBindSampler`, `glDeleteSamplers`, `glSamplerParameter*`, etc.),
// and omits GLES 3.0+ symbols that Android's native `libGLESv3.so` already provides.
//
// Linking `libcapri_gl3.so` with DT_NEEDED `libglshim.so` lets `dlsym` find all
// unprefixed `libglshim.so` symbols automatically while overriding `glXGetProcAddress`
// to resolve: gl4es_GetProcAddress -> libglshim dlsym -> libglshim gl4es_* -> libGLESv3.
#include <dlfcn.h>
#include <stdio.h>
#include <string.h>
#include <stdint.h>
#include <android/log.h>

#define TAG "CapriGL3"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, TAG, __VA_ARGS__)

static void *g_glshim = NULL;
static void *g_gles3 = NULL;
static void *(*g_gl4es_gpa)(const char *) = NULL;
static void *(*g_egl_gpa)(const char *) = NULL;

static void ensure_handles(void) {
    if (!g_glshim) {
        g_glshim = dlopen("libglshim.so", RTLD_NOW | RTLD_NOLOAD);
        if (!g_glshim) g_glshim = dlopen("libglshim.so", RTLD_NOW | RTLD_GLOBAL);
        if (g_glshim) {
            g_gl4es_gpa = (void *(*)(const char *)) dlsym(g_glshim, "gl4es_GetProcAddress");
        }
    }
    if (!g_gles3) {
        g_gles3 = dlopen("libGLESv3.so", RTLD_NOW | RTLD_NOLOAD);
        if (!g_gles3) g_gles3 = dlopen("libGLESv3.so", RTLD_NOW | RTLD_GLOBAL);
    }
    if (!g_egl_gpa) {
        void *egl = dlopen("libEGL.so", RTLD_NOW | RTLD_NOLOAD);
        if (!egl) egl = dlopen("libEGL.so", RTLD_NOW | RTLD_GLOBAL);
        if (egl) g_egl_gpa = (void *(*)(const char *)) dlsym(egl, "eglGetProcAddress");
    }
}

static void capri_gl_noop(void) {}

// Legacy / deprecated / compatibility-profile GL 3.0-3.3 entry points that
// libglshim.so and libGLESv3.so do not export. Returning a no-op lets LWJGL's
// check_GL30..check_GL33 pass so REAL functions like glGenSamplers, glBindSampler,
// glDeleteSamplers, glSamplerParameteri are populated in GLCapabilities instead of
// being left NULL / fatalError-ing in RenderSystem.initRenderer().
static int is_noop_stub_ok(const char *name) {
    static const char *const kStubs[] = {
        "glVertexAttribI1i", "glVertexAttribI2i", "glVertexAttribI3i",
        "glVertexAttribI1ui", "glVertexAttribI2ui", "glVertexAttribI3ui",
        "glVertexAttribI1iv", "glVertexAttribI2iv", "glVertexAttribI3iv",
        "glVertexAttribI1uiv", "glVertexAttribI2uiv", "glVertexAttribI3uiv",
        "glVertexAttribI4bv", "glVertexAttribI4sv", "glVertexAttribI4ubv", "glVertexAttribI4usv",
        "glBindFragDataLocation", "glBeginConditionalRender", "glEndConditionalRender",
        "glPrimitiveRestartIndex", "glGetActiveUniformName",
        "glProvokingVertex", "glTexImage2DMultisample", "glTexImage3DMultisample",
        "glVertexP2ui", "glVertexP3ui", "glVertexP4ui",
        "glVertexP2uiv", "glVertexP3uiv", "glVertexP4uiv",
        "glTexCoordP1ui", "glTexCoordP2ui", "glTexCoordP3ui", "glTexCoordP4ui",
        "glTexCoordP1uiv", "glTexCoordP2uiv", "glTexCoordP3uiv", "glTexCoordP4uiv",
        "glMultiTexCoordP1ui", "glMultiTexCoordP2ui", "glMultiTexCoordP3ui", "glMultiTexCoordP4ui",
        "glMultiTexCoordP1uiv", "glMultiTexCoordP2uiv", "glMultiTexCoordP3uiv", "glMultiTexCoordP4uiv",
        "glNormalP3ui", "glNormalP3uiv",
        "glColorP3ui", "glColorP4ui", "glColorP3uiv", "glColorP4uiv",
        "glSecondaryColorP3ui", "glSecondaryColorP3uiv",
        "glBindFragDataLocationIndexed", "glGetFragDataIndex",
        "glVertexAttribP1ui", "glVertexAttribP2ui", "glVertexAttribP3ui", "glVertexAttribP4ui",
        "glVertexAttribP1uiv", "glVertexAttribP2uiv", "glVertexAttribP3uiv", "glVertexAttribP4uiv",
        NULL
    };
    for (int i = 0; kStubs[i]; i++) {
        if (strcmp(name, kStubs[i]) == 0) return 1;
    }
    return 0;
}

__attribute__((visibility("default")))
void *glXGetProcAddress(const char *procname) {
    if (!procname || !procname[0]) return NULL;
    ensure_handles();
    const int dbg = (strcmp(procname, "glGenSamplers") == 0 ||
                     strcmp(procname, "glBindSampler") == 0 ||
                     strcmp(procname, "glGetString") == 0 ||
                     strcmp(procname, "glMapBufferRange") == 0 ||
                     strcmp(procname, "glUnmapBuffer") == 0);

    // Intercept glMapBufferRange so we can log/fall back to libGLESv3 if gl4es returns NULL.
    if (strcmp(procname, "glMapBufferRange") == 0) {
        extern void *capri_glMapBufferRange(unsigned int, intptr_t, intptr_t, unsigned int);
        return (void *) capri_glMapBufferRange;
    }

    if (g_gl4es_gpa) {
        void *p = g_gl4es_gpa(procname);
        if (p) {
            if (dbg) { fprintf(stderr, "[CapriGL3] %s -> gl4es_gpa %p\n", procname, p); fflush(stderr); }
            return p;
        }
    }
    if (g_glshim) {
        void *p = dlsym(g_glshim, procname);
        if (p) {
            if (dbg) { fprintf(stderr, "[CapriGL3] %s -> glshim %p\n", procname, p); fflush(stderr); }
            return p;
        }
        if (strncmp(procname, "gl", 2) == 0 && strlen(procname) < 120) {
            char alt[140];
            snprintf(alt, sizeof(alt), "gl4es_%s", procname);
            p = dlsym(g_glshim, alt);
            if (p) {
                if (dbg) { fprintf(stderr, "[CapriGL3] %s -> %s %p\n", procname, alt, p); fflush(stderr); }
                return p;
            }
        }
    }
    if (g_gles3) {
        void *p = dlsym(g_gles3, procname);
        if (p) {
            if (dbg) { fprintf(stderr, "[CapriGL3] %s -> gles3 %p\n", procname, p); fflush(stderr); }
            return p;
        }
    }
    if (g_egl_gpa) {
        void *p = g_egl_gpa(procname);
        if (p) {
            if (dbg) { fprintf(stderr, "[CapriGL3] %s -> egl_gpa %p\n", procname, p); fflush(stderr); }
            return p;
        }
    }
    if (is_noop_stub_ok(procname)) {
        return (void *) capri_gl_noop;
    }
    static int null_count = 0;
    if (dbg || null_count < 30) {
        null_count++;
        fprintf(stderr, "[CapriGL3-NULL] %s\n", procname);
        fflush(stderr);
    }
    return NULL;
}

__attribute__((visibility("default")))
void *glXGetProcAddressARB(const char *procname) {
    return glXGetProcAddress(procname);
}

// Forwarders for the GL 3.3 sampler functions missing unprefixed aliases in libglshim.so.
typedef void (*pfn_glGenSamplers)(int, unsigned int *);
typedef void (*pfn_glDeleteSamplers)(int, const unsigned int *);
typedef void (*pfn_glBindSampler)(unsigned int, unsigned int);
typedef void (*pfn_glSamplerParameteri)(unsigned int, unsigned int, int);
typedef void (*pfn_glSamplerParameterf)(unsigned int, unsigned int, float);
typedef void (*pfn_glSamplerParameteriv)(unsigned int, unsigned int, const int *);
typedef void (*pfn_glSamplerParameterfv)(unsigned int, unsigned int, const float *);
typedef void (*pfn_glSamplerParameterIiv)(unsigned int, unsigned int, const int *);
typedef void (*pfn_glSamplerParameterIuiv)(unsigned int, unsigned int, const unsigned int *);

#define RESOLVE_GL(name, type) \
    static type fn = NULL; \
    if (!fn) { fn = (type) glXGetProcAddress(#name); }

__attribute__((visibility("default")))
void *capri_glMapBufferRange(unsigned int target, intptr_t offset, intptr_t length, unsigned int access) {
    ensure_handles();
    typedef void *(*pfn_mbr)(unsigned int, intptr_t, intptr_t, unsigned int);
    static pfn_mbr s_shim_mbr = NULL;
    static pfn_mbr s_es3_mbr = NULL;
    if (!s_shim_mbr && g_glshim) {
        s_shim_mbr = (pfn_mbr) dlsym(g_glshim, "gl4es_glMapBufferRange");
        if (!s_shim_mbr) s_shim_mbr = (pfn_mbr) dlsym(g_glshim, "glMapBufferRange");
    }
    if (!s_es3_mbr && g_gles3) {
        s_es3_mbr = (pfn_mbr) dlsym(g_gles3, "glMapBufferRange");
    }
    void *ptr = NULL;
    if (s_shim_mbr) ptr = s_shim_mbr(target, offset, length, access);
    if (!ptr && s_es3_mbr) {
        ptr = s_es3_mbr(target, offset, length, access);
        if (ptr) return ptr;
    }
    if (!ptr) {
        static int fail_log = 0;
        if (fail_log < 10) {
            fail_log++;
            fprintf(stderr, "[CapriGL3] glMapBufferRange NULL target=0x%x off=%ld len=%ld access=0x%x\n",
                    target, (long)offset, (long)length, access);
            fflush(stderr);
        }
    }
    return ptr;
}

__attribute__((visibility("default")))
void glGenSamplers(int count, unsigned int *samplers) {
    RESOLVE_GL(glGenSamplers, pfn_glGenSamplers);
    if (fn) fn(count, samplers);
}

__attribute__((visibility("default")))
void glDeleteSamplers(int count, const unsigned int *samplers) {
    RESOLVE_GL(glDeleteSamplers, pfn_glDeleteSamplers);
    if (fn) fn(count, samplers);
}

__attribute__((visibility("default")))
void glBindSampler(unsigned int unit, unsigned int sampler) {
    RESOLVE_GL(glBindSampler, pfn_glBindSampler);
    if (fn) fn(unit, sampler);
}

__attribute__((visibility("default")))
void glSamplerParameteri(unsigned int sampler, unsigned int pname, int param) {
    RESOLVE_GL(glSamplerParameteri, pfn_glSamplerParameteri);
    if (fn) fn(sampler, pname, param);
}

__attribute__((visibility("default")))
void glSamplerParameterf(unsigned int sampler, unsigned int pname, float param) {
    RESOLVE_GL(glSamplerParameterf, pfn_glSamplerParameterf);
    if (fn) fn(sampler, pname, param);
}

__attribute__((visibility("default")))
void glSamplerParameteriv(unsigned int sampler, unsigned int pname, const int *params) {
    RESOLVE_GL(glSamplerParameteriv, pfn_glSamplerParameteriv);
    if (fn) fn(sampler, pname, params);
}

__attribute__((visibility("default")))
void glSamplerParameterfv(unsigned int sampler, unsigned int pname, const float *params) {
    RESOLVE_GL(glSamplerParameterfv, pfn_glSamplerParameterfv);
    if (fn) fn(sampler, pname, params);
}

__attribute__((visibility("default")))
void glSamplerParameterIiv(unsigned int sampler, unsigned int pname, const int *params) {
    RESOLVE_GL(glSamplerParameterIiv, pfn_glSamplerParameterIiv);
    if (fn) fn(sampler, pname, params);
}

__attribute__((visibility("default")))
void glSamplerParameterIuiv(unsigned int sampler, unsigned int pname, const unsigned int *params) {
    RESOLVE_GL(glSamplerParameterIuiv, pfn_glSamplerParameterIuiv);
    if (fn) fn(sampler, pname, params);
}
