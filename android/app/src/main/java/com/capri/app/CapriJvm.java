package com.capri.app;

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
}
