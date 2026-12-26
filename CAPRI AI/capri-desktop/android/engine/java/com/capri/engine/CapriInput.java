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

    private static int clickLogCount = 0;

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
            boolean grabbed = grab != null && grab.getBoolean(null);
            if (grabbed) {
                // In grab mode AndroidDisplay ignores coordinate events and
                // pollMouse() reports mouseX - mouseLastX as camera look.
                // setMouseButtonInGrabMode queues a single zero-delta button
                // event without resetting mouseLastX/mouseLastY (which
                // putMouseEventWithCoords would do, causing a camera jump).
                if (setMouseButtonInGrabMode != null) {
                    setMouseButtonInGrabMode.invoke(null, (byte) button, (byte) (down ? 1 : 0));
                }
            } else {
                // In GUI mode LWJGL's Mouse.next() reads absolute event_x and
                // event_y from the queued event (not from AndroidDisplay.mouseX/Y).
                // Passing (0,0) made every tap click the top-left corner instead
                // of Singleplayer/Multiplayer/other touched GUI buttons.
                int x = mouseX != null ? mouseX.getInt(null) : 0;
                int y = mouseY != null ? mouseY.getInt(null) : 0;
                if (putMouseEventWithCoords != null) {
                    putMouseEventWithCoords.invoke(null, (byte) button, (byte) (down ? 1 : 0),
                            x, y, 0, System.nanoTime());
                    if (down && clickLogCount < 12) {
                        clickLogCount++;
                        System.err.println("[CapriInput] gui click button=" + button
                                + " at (" + x + "," + y + ")");
                    }
                }
            }
            if (button == 0 && mouseLeft != null) mouseLeft.setBoolean(null, down);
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
