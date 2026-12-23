package com.capri.engine;

import java.lang.reflect.Field;
import java.lang.reflect.Method;

// Runs inside Capri's OpenJDK game JVM. Capri's Android UI calls into this
// class through libcaprijvm.so to forward touches and key presses into the
// Android LWJGL2 display layer.
public final class CapriInput {
    private static Class<?> display;
    private static Method setKey;
    private static Method putMouseEventWithCoords;
    private static Method setMouseButtonInGrabMode;
    private static Field mouseX;
    private static Field mouseY;
    private static Field mouseLeft;
    private static Field grab;
    private static Field windowWidth;
    private static Field windowHeight;

    private CapriInput() {}

    private static synchronized void init() {
        if (display != null) return;
        try {
            Class<?> c = Class.forName("org.lwjgl.opengl.AndroidDisplay");
            setKey = c.getMethod("setKey", int.class, char.class, boolean.class);
            putMouseEventWithCoords = c.getMethod("putMouseEventWithCoords",
                    byte.class, byte.class, int.class, int.class, int.class, long.class);
            setMouseButtonInGrabMode = c.getMethod("setMouseButtonInGrabMode", byte.class, byte.class);
            mouseX = c.getField("mouseX");
            mouseY = c.getField("mouseY");
            mouseLeft = c.getField("mouseLeft");
            grab = c.getField("grab");
            windowWidth = c.getField("windowWidth");
            windowHeight = c.getField("windowHeight");
            display = c;
        } catch (Throwable err) {
            System.err.println("[CapriInput] display bridge unavailable: " + err);
        }
    }

    public static void key(int code, boolean down) {
        init();
        if (setKey == null) return;
        try {
            setKey.invoke(null, code, '\0', down);
        } catch (Throwable ignored) { /* keep the game alive */ }
    }

    public static void mouseMove(int x, int y) {
        init();
        if (mouseX == null) return;
        try {
            mouseX.setInt(null, x);
            mouseY.setInt(null, y);
        } catch (Throwable ignored) { /* keep the game alive */ }
    }

    public static void mouseButton(int button, boolean down) {
        init();
        if (display == null) return;
        try {
            setMouseButtonInGrabMode.invoke(null, (byte) button, (byte) (down ? 1 : 0));
            if (button == 0) mouseLeft.setBoolean(null, down);
            putMouseEventWithCoords.invoke(null, (byte) button, (byte) (down ? 1 : 0), 0, 0, 0, System.nanoTime());
        } catch (Throwable ignored) { /* keep the game alive */ }
    }

    public static void grab(boolean value) {
        init();
        if (grab == null) return;
        try {
            grab.setBoolean(null, value);
        } catch (Throwable ignored) { /* keep the game alive */ }
    }

    public static void resize(int w, int h) {
        init();
        if (windowWidth == null) return;
        try {
            windowWidth.setInt(null, w);
            windowHeight.setInt(null, h);
        } catch (Throwable ignored) { /* keep the game alive */ }
    }
}
