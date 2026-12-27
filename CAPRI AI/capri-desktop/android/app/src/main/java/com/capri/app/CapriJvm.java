package com.capri.app;

import android.view.Surface;

// Bridge into Capri's own native launcher glue (libcaprijvm.so).
final class CapriJvm {
    static {
        System.loadLibrary("caprijvm");
    }

    private CapriJvm() {}

    // Creates an OpenJDK runtime in-process from runtimeDir, then invokes
    // mainClass.main(programArgs) on the calling thread. jvmArgs are standard
    // java launcher options (for example -Xmx256m, -D...=...). Blocks until
    // main returns. Must be called from a background thread.
    static native int launch(String runtimeDir, String workDir, String mainClass,
                             String[] jvmArgs, String[] programArgs);

    // Game surface (EGL) managed by Capri's native glue and shared with the
    // embedded JVM's LWJGL2 layer.
    static native int surfaceCreated(Surface surface, int width, int height);
    static native void setGameActivity(CapriGameActivity activity);
    static native int surfaceChanged(int width, int height);
    static native void surfaceDestroyed();
    static native int eglWidth();
    static native int eglHeight();

    // Input forwarding into the running game JVM (LWJGL key/mouse codes).
    static native void inputKey(int code, boolean down);
    static native void inputMouseMove(int x, int y);
    static native void inputMouseMoveNorm(float nx, float ny);
    static native void inputMouseDelta(float dx, float dy);
    static native void inputMouseScroll(float horizontal, float vertical);
    static native boolean isCursorGrabbed();
    static native void inputMouseButton(int button, boolean down);
    static native void inputGrab(boolean grab);
    static native void inputResize(int width, int height);
}
