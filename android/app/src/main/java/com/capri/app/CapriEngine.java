package com.capri.app;

import android.content.Context;
import android.os.Build;
import android.util.Log;

import org.tukaani.xz.XZInputStream;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLongArray;

// Capri's own Java Edition runtime manager. It downloads the open-source
// OpenJDK Android runtime required by each Minecraft version into private storage, unpacks it, and
// launches Java classes inside Capri through libcaprijvm.so (no external
// launcher app and no exec of a JVM binary).
final class CapriEngine {
    private static final String TAG = "CapriEngine";
    private static final String RUNTIME_NAME = "jre-21";
    private static final String ENGINE_ASSET_BASE =
            "https://github.com/cp00004/capri/releases/download/capri-engine/";
    private static final String RUNTIME_TAG = "capri-jre21-v1";
    private static final String JAVA25_ASSET_BASE =
            "https://github.com/Project-crafting/openjdk-android-hostcraft/releases/download/openjdk-2026.11.01-0456/";
    private static final AtomicBoolean BUSY = new AtomicBoolean(false);

    interface Progress {
        void onProgress(String stage, long done, long total, boolean known);
    }

    private CapriEngine() {}

    static File engineDir(Context context) {
        return new File(context.getFilesDir(), "engine");
    }

    static File runtimeDir(Context context) {
        return new File(engineDir(context), RUNTIME_NAME);
    }

    // Capri ships two Android OpenJDK runtimes: Java 21 (for legacy/LWJGL2 and
    // Java 8-21 Minecraft versions) and Java 25 (for modern Java 22+ versions).
    // Mojang's version JSON declares the *required* Java version (e.g. 8 for
    // 1.8.9), so map it to the closest Capri runtime that can run that version.
    static int runtimeMajor(int required) {
        return required > 21 ? 25 : 21;
    }

    static File runtimeDir(Context context, int major) {
        major = runtimeMajor(major);
        File container = new File(engineDir(context), "jre-" + major);
        return major == 25 ? new File(container, "java-25-openjdk") : container;
    }

    static File workDir(Context context) {
        return new File(engineDir(context), "work");
    }

    static String abiTag() {
        String abi = null;
        if (Build.SUPPORTED_ABIS != null && Build.SUPPORTED_ABIS.length > 0) {
            abi = Build.SUPPORTED_ABIS[0];
        }
        if (abi == null) abi = Build.CPU_ABI;
        if (abi == null) return "x86_64";
        switch (abi) {
            case "arm64-v8a":
                return "arm64";
            case "armeabi-v7a":
                return "arm";
            case "x86":
                return "x86";
            case "x86_64":
                return "x86_64";
            default:
                return "x86_64";
        }
    }

    private static String java25Abi(String abi) {
        if ("arm64".equals(abi)) return "aarch64";
        if ("arm".equals(abi)) return "arm";
        if ("x86_64".equals(abi)) return "x86_64";
        return null;
    }

    private static String java25Sha256(String name) {
        if ("jre-25-aarch64.tar.xz".equals(name)) return "4e423dc5054e4afc7ef3fe4c64dedad78935361fecdebeef647b4ef8bbd88593";
        if ("jre-25-arm.tar.xz".equals(name)) return "87b36d7cc64ddbb776dae5318602a4e847e3c50e19807e1d5ff32bbdc756cc6c";
        if ("jre-25-x86_64.tar.xz".equals(name)) return "5ae8fc8075e6d5dd39614f5f1f4c844e046c6ad389b85bba9ff511a470c90126";
        return null;
    }

    static boolean isRuntimeReady(Context context) {
        return isRuntimeReady(context, 21);
    }

    static boolean isRuntimeReady(Context context, int major) {
        major = runtimeMajor(major);
        File r = runtimeDir(context, major);
        return new File(r, ".capri-ready").isFile()
                && new File(r, "release").isFile()
                && new File(r, "lib/modules").isFile()
                && new File(r, "lib/libjli.so").isFile()
                && new File(r, "lib/server/libjvm.so").isFile();
    }

    // Downloads and unpacks the OpenJDK runtime if it is not already ready.
    // Safe to call from a background thread; returns true when the runtime is
    // usable. The archive is kept in Capri's cache only while unpacking.
    static synchronized boolean ensureRuntime(Context context, Progress progress) throws IOException {
        return ensureRuntime(context, 21, progress);
    }

    static synchronized boolean ensureRuntime(Context context, int major, Progress progress) throws IOException {
        Context app = context.getApplicationContext();
        final int runtimeMajor = runtimeMajor(major);
        if (isRuntimeReady(app, runtimeMajor)) {
            Log.i(TAG, "OpenJDK " + runtimeMajor + " runtime already ready at " + runtimeDir(app, runtimeMajor));
            return true;
        }
        File engine = engineDir(app);
        File downloads = new File(engine, "download");
        if (!downloads.exists() && !downloads.mkdirs()) {
            throw new IOException("cannot create " + downloads);
        }
        String abi = abiTag();
        String java25Abi = java25Abi(abi);
        if (runtimeMajor == 25 && java25Abi == null) {
            throw new IOException("Java 25 runtime is unavailable for Android " + abi + "; Minecraft " + major + " cannot launch on this device yet");
        }
        String[] archives = runtimeMajor == 21
                ? new String[] { "jre-21-universal.tar.xz", "jre-21-bin-" + abi + ".tar.xz" }
                : new String[] { "jre-25-" + java25Abi + ".tar.xz" };
        final AtomicLongArray archiveDone = new AtomicLongArray(archives.length);
        final AtomicLongArray archiveTotal = new AtomicLongArray(archives.length);
        ExecutorService pool = Executors.newFixedThreadPool(archives.length);
        List<Future<Boolean>> tasks = new ArrayList<>();
        try {
            for (int i = 0; i < archives.length; i++) {
                final int index = i;
                final String name = archives[i];
                final File out = new File(downloads, name);
                final String url = major == 21 ? ENGINE_ASSET_BASE + name : JAVA25_ASSET_BASE + name;
                Log.i(TAG, "downloading " + url);
                tasks.add(pool.submit(() -> {
                    boolean ok = FastDownload.download(url, out, RUNTIME_TAG + "-" + runtimeMajor + "|" + name, 0,
                            (done, total, known) -> {
                                if (known && total > 0) {
                                    archiveDone.set(index, done);
                                    archiveTotal.set(index, total);
                                }
                                long sumDone = 0;
                                long sumTotal = 0;
                                for (int n = 0; n < archives.length; n++) {
                                    sumDone += archiveDone.get(n);
                                    sumTotal += archiveTotal.get(n);
                                }
                                if (progress != null) progress.onProgress("download runtime", sumDone, sumTotal, sumTotal > 0);
                            });
                    if (!ok || !out.isFile() || out.length() == 0) throw new IOException("download failed: " + url);
                    if (runtimeMajor == 25 && !java25Sha256(name).equals(sha256(out))) {
                        FastDownload.reset(out);
                        out.delete();
                        throw new IOException("Java 25 runtime checksum failed for " + name);
                    }
                    Log.i(TAG, "downloaded " + name + " (" + out.length() + " bytes)");
                    return true;
                }));
            }
            for (Future<Boolean> task : tasks) {
                if (!task.get()) throw new IOException("runtime download failed");
            }
        } catch (Exception err) {
            Throwable cause = err.getCause() == null ? err : err.getCause();
            if (cause instanceof IOException) throw (IOException) cause;
            throw new IOException("runtime download failed", cause);
        } finally {
            pool.shutdownNow();
        }

        File staging = new File(engine, "jre-" + runtimeMajor + ".tmp");
        deleteTree(staging);
        if (!staging.mkdirs()) throw new IOException("cannot create " + staging);
        try {
            for (String name : archives) {
                File archive = new File(downloads, name);
                Log.i(TAG, "unpacking " + name);
                if (progress != null) progress.onProgress("unpack " + name, 0, 0, false);
                extractTarXz(archive, staging);
            }
            File stagedRuntime = runtimeMajor == 25 ? new File(staging, "java-25-openjdk") : staging;
            if (!new File(stagedRuntime, "lib/server/libjvm.so").isFile()
                    || !new File(stagedRuntime, "lib/libjli.so").isFile()
                    || !new File(stagedRuntime, "lib/modules").isFile()) {
                throw new IOException("runtime archive did not contain a complete OpenJDK runtime");
            }
            writeText(new File(stagedRuntime, ".capri-ready"), RUNTIME_TAG + "-" + runtimeMajor + "\n");
            File target = new File(engine, "jre-" + runtimeMajor);
            deleteTree(target);
            if (!staging.renameTo(target)) {
                throw new IOException("cannot move runtime into place: " + target);
            }
            Log.i(TAG, "OpenJDK runtime ready at " + target);
            return true;
        } catch (IOException err) {
            deleteTree(staging);
            throw err;
        } finally {
            for (String name : archives) {
                File archive = new File(downloads, name);
                FastDownload.reset(archive);
                if (archive.exists()) archive.delete();
            }
        }
    }

    private static String sha256(File file) throws IOException {
        try (InputStream in = new BufferedInputStream(new FileInputStream(file))) {
            java.security.MessageDigest digest = java.security.MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[64 * 1024];
            int n;
            while ((n = in.read(buffer)) != -1) digest.update(buffer, 0, n);
            StringBuilder hex = new StringBuilder(64);
            for (byte b : digest.digest()) hex.append(String.format(java.util.Locale.ROOT, "%02x", b & 0xff));
            return hex.toString();
        } catch (java.security.NoSuchAlgorithmException impossible) {
            throw new IOException("SHA-256 is unavailable", impossible);
        }
    }

    // Runs Capri's own Java probe class inside the OpenJDK runtime. This is the
    // Stage 1 proof that our JNI glue + runtime start a real JVM inside Capri.
    static boolean startProbe(final Context context) {
        if (!BUSY.compareAndSet(false, true)) return false;
        final Context app = context.getApplicationContext();
        Thread t = new Thread(() -> {
            String result = "error=unknown";
            try {
                Log.i(TAG, "probe: preparing runtime (abi=" + abiTag() + ")");
                ensureRuntime(app, (stage, done, total, known) -> {
                    if (known && total > 0) {
                        Log.i(TAG, "probe: " + stage + " " + done + "/" + total);
                    } else {
                        Log.i(TAG, "probe: " + stage);
                    }
                });
                File probeJar = extractAsset(app, "engine/capri-probe.jar",
                        new File(engineDir(app), "capri-probe.jar"));
                File bridgeJar = extractAsset(app, "engine/capri-glfw-bridge.jar",
                        new File(engineDir(app), "capri-glfw-bridge.jar"));
                extractAsset(app, "engine/capri-lwjgl-android.jar",
                        new File(engineDir(app), "capri-lwjgl-android.jar"));
                Log.i(TAG, "probe jar: " + probeJar.getAbsolutePath() + " (" + probeJar.length() + " bytes)");
                File work = workDir(app);
                File tmp = new File(work, "tmp");
                if (!work.exists()) work.mkdirs();
                if (!tmp.exists()) tmp.mkdirs();
                File resultFile = new File(work, "probe-result.txt");
                File scratchFile = new File(work, "scratch.txt");
                if (resultFile.exists()) resultFile.delete();
                if (scratchFile.exists()) scratchFile.delete();
                File runtime = runtimeDir(app);
                String[] jvmArgs = {
                        "-Djava.home=" + runtime.getAbsolutePath(),
                        "-Djava.io.tmpdir=" + tmp.getAbsolutePath(),
                        "-Duser.home=" + work.getAbsolutePath(),
                        "-Djava.class.path=" + probeJar.getAbsolutePath() + File.pathSeparator + bridgeJar.getAbsolutePath(),
                        "-Xmx256m",
                        "-Xrs"
                };
                String[] programArgs = {
                        resultFile.getAbsolutePath(),
                        scratchFile.getAbsolutePath()
                };
                int exit = CapriJvm.launch(runtime.getAbsolutePath(), work.getAbsolutePath(),
                        "com.capri.engine.CapriProbe", jvmArgs, programArgs);
                String report = resultFile.isFile() ? readText(resultFile) : "(no probe report file)";
                Log.i(TAG, "PROBE_EXIT=" + exit);
                Log.i(TAG, "PROBE_REPORT_BEGIN\n" + report + "PROBE_REPORT_END");
                result = "exit=" + exit + "\n" + report;
            } catch (Throwable err) {
                Log.e(TAG, "probe failed", err);
                result = "error=" + err;
            } finally {
                try {
                    writeText(new File(engineDir(app), "probe-result.txt"), result);
                } catch (Throwable ignored) {
                    /* best effort */
                }
                BUSY.set(false);
                Log.i(TAG, "PROBE_DONE");
            }
        }, "capri-engine-probe");
        t.start();
        return true;
    }

    static void ensureEngineJars(Context context) throws IOException {
        File eng = engineDir(context);
        if (!eng.exists()) eng.mkdirs();
        extractAsset(context, "engine/capri-probe.jar", new File(eng, "capri-probe.jar"));
        extractAsset(context, "engine/capri-glfw-bridge.jar", new File(eng, "capri-glfw-bridge.jar"));
        extractAsset(context, "engine/capri-lwjgl-android.jar", new File(eng, "capri-lwjgl-android.jar"));
    }

    private static File extractAsset(Context context, String name, File target) throws IOException {
        File parent = target.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        try (InputStream in = context.getAssets().open(name);
             OutputStream out = new FileOutputStream(target)) {
            copy(in, out);
        }
        return target;
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    }

    private static String readText(File file) throws IOException {
        try (InputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            copy(in, out);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static void writeText(File file, String text) throws IOException {
        File parent = file.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }

    private static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) for (File k : kids) deleteTree(k);
        }
        f.delete();
    }

    // Minimal ustar reader on top of XZInputStream. The OpenJDK runtime
    // tarballs only use regular files, directories and a few legal/ symlinks.
    private static void extractTarXz(File archive, File dest) throws IOException {
        try (InputStream raw = new BufferedInputStream(new FileInputStream(archive));
             XZInputStream xz = new XZInputStream(raw)) {
            byte[] header = new byte[512];
            String longName = null;
            String paxPath = null;
            while (true) {
                int got = readHeader(xz, header);
                if (got == 0) break;
                if (got < 512) throw new EOFException("truncated tar header in " + archive.getName());
                if (isZeroBlock(header)) break;
                String name = cString(header, 0, 100);
                long size = parseNumber(header, 124, 12);
                char type = (char) (header[156] & 0xff);
                String link = cString(header, 157, 100);
                String prefix = cString(header, 345, 155);
                if (prefix.length() > 0) name = prefix + "/" + name;

                if (type == 'L') {
                    byte[] data = readBytes(xz, size);
                    longName = new String(data, StandardCharsets.UTF_8).replace("\0", "").trim();
                    skipPadding(xz, size);
                    continue;
                }
                if (type == 'x' || type == 'g') {
                    byte[] data = readBytes(xz, size);
                    if (type == 'x') {
                        String p = parsePaxPath(new String(data, StandardCharsets.UTF_8));
                        if (p != null) paxPath = p;
                    }
                    skipPadding(xz, size);
                    continue;
                }
                if (longName != null) {
                    name = longName;
                    longName = null;
                }
                if (paxPath != null) {
                    name = paxPath;
                    paxPath = null;
                }

                name = name.replace('\\', '/');
                while (name.startsWith("./")) name = name.substring(2);
                if (name.endsWith("/")) name = name.substring(0, name.length() - 1);

                boolean safe = name.length() > 0
                        && !name.startsWith("/")
                        && !name.equals("..")
                        && !name.startsWith("../")
                        && !name.contains("/../")
                        && !name.endsWith("/..");
                File target = null;
                if (safe) {
                    File destCanon = dest.getCanonicalFile();
                    target = new File(dest, name).getCanonicalFile();
                    String destPath = destCanon.getPath();
                    String targetPath = target.getPath();
                    if (!targetPath.equals(destPath) && !targetPath.startsWith(destPath + File.separator)) {
                        safe = false;
                    }
                }
                if (!safe) {
                    Log.w(TAG, "skipping unsafe tar entry: " + name);
                    skipPadding(xz, size);
                    continue;
                }

                if (type == '5') {
                    if (!target.exists() && !target.mkdirs()) {
                        throw new IOException("mkdir failed: " + target);
                    }
                } else if (type == '0' || type == 0) {
                    File parent = target.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new IOException("mkdir failed: " + parent);
                    }
                    try (OutputStream out = new BufferedOutputStream(new FileOutputStream(target))) {
                        copyN(xz, out, size);
                    }
                    skipPadding(xz, size);
                    continue;
                } else if (type == '2') {
                    // Only legal/ contains symlinks in the runtime tarballs.
                    // They are not needed to run the JVM, so skip them.
                } else if (type == '1') {
                    File linkTarget = new File(dest, link).getCanonicalFile();
                    if (linkTarget.isFile()) {
                        File parent = target.getParentFile();
                        if (parent != null) parent.mkdirs();
                        try (InputStream in = new FileInputStream(linkTarget);
                             OutputStream out = new FileOutputStream(target)) {
                            copy(in, out);
                        }
                    }
                }
                skipPadding(xz, size);
            }
        }
    }

    private static int readHeader(InputStream in, byte[] header) throws IOException {
        int off = 0;
        while (off < header.length) {
            int n = in.read(header, off, header.length - off);
            if (n < 0) return off;
            off += n;
        }
        return off;
    }

    private static boolean isZeroBlock(byte[] header) {
        for (byte b : header) if (b != 0) return false;
        return true;
    }

    private static String cString(byte[] data, int off, int len) {
        int end = off;
        int max = off + len;
        while (end < max && data[end] != 0) end++;
        return new String(data, off, end - off, StandardCharsets.UTF_8);
    }

    private static long parseNumber(byte[] data, int off, int len) {
        if ((data[off] & 0x80) != 0) {
            long value = 0;
            for (int i = off + 1; i < off + len; i++) value = (value << 8) | (data[i] & 0xff);
            return value;
        }
        String s = cString(data, off, len).trim();
        if (s.length() == 0) return 0;
        try {
            return Long.parseLong(s, 8);
        } catch (NumberFormatException err) {
            return 0;
        }
    }

    private static byte[] readBytes(InputStream in, long size) throws IOException {
        if (size > 16 * 1024 * 1024) throw new IOException("tar metadata too large: " + size);
        ByteArrayOutputStream out = new ByteArrayOutputStream((int) Math.max(0, size));
        copyN(in, out, size);
        return out.toByteArray();
    }

    private static void copyN(InputStream in, OutputStream out, long size) throws IOException {
        byte[] buf = new byte[8192];
        long left = size;
        while (left > 0) {
            int want = (int) Math.min(buf.length, left);
            int n = in.read(buf, 0, want);
            if (n < 0) throw new EOFException("unexpected end of tar data");
            out.write(buf, 0, n);
            left -= n;
        }
    }

    private static void skipPadding(InputStream in, long size) throws IOException {
        long pad = (512 - (size % 512)) % 512;
        skipN(in, pad);
    }

    private static void skipN(InputStream in, long count) throws IOException {
        long left = count;
        byte[] buf = new byte[512];
        while (left > 0) {
            int want = (int) Math.min(buf.length, left);
            int n = in.read(buf, 0, want);
            if (n < 0) throw new EOFException("unexpected end of tar stream");
            left -= n;
        }
    }

    private static String parsePaxPath(String text) {
        int pos = 0;
        while (pos < text.length()) {
            int sp = text.indexOf(' ', pos);
            if (sp < 0) break;
            int len;
            try {
                len = Integer.parseInt(text.substring(pos, sp));
            } catch (NumberFormatException err) {
                break;
            }
            if (len <= 0 || pos + len > text.length()) break;
            String record = text.substring(sp + 1, pos + len);
            if (record.startsWith("path=")) {
                String value = record.substring(5);
                if (value.endsWith("\n")) value = value.substring(0, value.length() - 1);
                return value;
            }
            pos += len;
        }
        return null;
    }
}
