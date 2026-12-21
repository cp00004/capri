/*
 * Capri's Android context implementation for the LWJGL2 fork (BSD licensed,
 * derived from LWJGL's AndroidContextImplementation).
 *
 * The original used Android's javax.microedition.khronos.egl Java objects,
 * which only exist inside Android's own runtime. Capri's game runs in a
 * separate OpenJDK VM inside the same process, so the EGL handles live in
 * Capri's native layer (libcaprijvm.so) and are driven through these natives.
 */
package org.lwjgl.opengl;

import org.lwjgl.LWJGLException;

import java.nio.ByteBuffer;
import java.nio.IntBuffer;

public final class AndroidContextImplementation implements ContextImplementation {
	static {
		System.loadLibrary("caprijvm");
	}

	public static boolean current = true;

	private static native void nMakeCurrent(boolean current);
	private static native void nSwapBuffers();
	private static native boolean nIsCurrent();
	private static native void nSetSwapInterval(int interval);

	public ByteBuffer create(PeerInfo peer_info, IntBuffer attribs, ByteBuffer shared_context_handle) throws LWJGLException {
		return ByteBuffer.allocate(4);
	}

	public void releaseDrawable(ByteBuffer context_handle) throws LWJGLException {
	}

	public void swapBuffers() throws LWJGLException {
		nSwapBuffers();
	}

	public void releaseCurrentContext() throws LWJGLException {
		current = false;
		nMakeCurrent(false);
	}

	public void update(ByteBuffer context_handle) {
	}

	public void makeCurrent(PeerInfo peer_info, ByteBuffer handle) throws LWJGLException {
		nMakeCurrent(true);
		current = true;
	}

	public boolean isCurrent(ByteBuffer handle) throws LWJGLException {
		return nIsCurrent();
	}

	public void setSwapInterval(int value) {
		nSetSwapInterval(value);
	}

	public void destroy(PeerInfo peer_info, ByteBuffer handle) throws LWJGLException {
	}
}
