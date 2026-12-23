// Capri's minimal JNI callback bridge for the bundled Android libglfw.so.
//
// libglfw.so's Java_git_artdeell_dnbootstrap_glfw_GLFW_initialize caches this
// class and its static method IDs in native globals; glfwInit() later calls
// receiveInit() through those globals. Without an initialized bridge class,
// android_notify_init() dereferences a null JavaVM pointer and crashes the JVM.
// The class is deliberately self-contained: no launcher or GPL app code.
package git.artdeell.dnbootstrap.glfw;

import java.nio.ByteBuffer;

public final class GLFW {
    private GLFW() {
    }

    public static void receiveInit() {
    }

    public static void receiveGrabState(boolean grabbed) {
    }

    public static void receiveCursorPos(double x, double y) {
    }

    public static GLFWCursor loadCursor(ByteBuffer pixels, int width, int height, int xhot, int yhot) {
        return new GLFWCursor();
    }

    public static void useCursor(GLFWCursor cursor) {
    }

    public static String getClipboardString() {
        return "";
    }

    public static void setClipboardString(String text) {
    }

    public static void enableDirectGamepad(ByteBuffer buttons, ByteBuffer axes) {
    }
}
