package com.capri.app;

import android.app.ActivityManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipInputStream;

// Capri's own Java Edition launcher for Android.
//
// It installs a Minecraft version straight from Mojang's public metadata into
// Capri's private storage (client jar, libraries, asset index and assets) and
// launches the game inside Capri's OpenJDK runtime through libcaprijvm.so.
// No external launcher app is downloaded or installed.
final class CapriCraft {
    private static final String TAG = "CapriCraft";
    static final String DEFAULT_VERSION = "1.8.9";
    private static final String MANIFEST_URL = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
    private static final String RESOURCE_BASE = "https://resources.download.minecraft.net/";
    private static final String USER_AGENT = "CapriLauncher/1.0";

    private static final AtomicBoolean BUSY = new AtomicBoolean(false);
    private static volatile boolean running = false;
    private static volatile String stage = "idle";
    private static volatile String message = "Ready";
    private static volatile int percent = 0;
    private static volatile String activeVersion = "";
    private static volatile String lastError = "";

    interface Progress {
        void on(String stage, int percent, String message);
    }

    private CapriCraft() {}

    // ---- paths ----

    static File root(Context context) {
        return new File(CapriEngine.engineDir(context), "minecraft");
    }

    static File versionsDir(Context context) {
        return new File(root(context), "versions");
    }

    static File librariesDir(Context context) {
        return new File(root(context), "libraries");
    }

    static File assetsDir(Context context) {
        return new File(root(context), "assets");
    }

    static File versionDir(Context context, String id) {
        return new File(versionsDir(context), id);
    }

    // ---- instances & mods ----

    static String safeInstanceName(String name) {
        String s = name == null ? "" : name.trim();
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isLetterOrDigit(c) || c == '_' || c == '-' || c == '.') out.append(c);
            else out.append('_');
        }
        String res = out.toString();
        while (res.startsWith(".")) res = res.substring(1);
        if (res.isEmpty() || "instances".equals(res) || "default".equalsIgnoreCase(res)) res = "default";
        return res;
    }

    static File instancesRoot(Context context) {
        return new File(root(context), "instances");
    }

    // Resolves an instance name (or a path inside Capri's minecraft root) to its
    // real game directory. The default directory stays root(context) so vanilla
    // worlds and saves keep working without an instance selected.
    static File resolveInstanceDir(Context context, String instance) {
        if (instance == null || instance.trim().isEmpty()) return root(context);
        String s = instance.trim().replace('\\', '/');
        String rootPath = root(context).getAbsolutePath().replace('\\', '/');
        if (s.equals(rootPath) || s.startsWith(rootPath + "/")) return new File(s);
        return new File(instancesRoot(context), safeInstanceName(s));
    }

    static File instanceDir(Context context, String instance) {
        File dir = resolveInstanceDir(context, instance);
        if (!dir.exists()) dir.mkdirs();
        for (String sub : new String[] { "mods", "saves", "config", "resourcepacks", "shaderpacks" }) {
            File d = new File(dir, sub);
            if (!d.exists()) d.mkdirs();
        }
        return dir;
    }

    static File modsDir(Context context, String instance) {
        File m = new File(resolveInstanceDir(context, instance), "mods");
        if (!m.exists()) m.mkdirs();
        return m;
    }

    static String cleanModName(String filename, String url) {
        String raw = filename == null ? "" : filename.trim();
        if (raw.isEmpty() && url != null) {
            try {
                String path = new URL(url).getPath();
                int slash = path.lastIndexOf('/');
                raw = slash >= 0 ? path.substring(slash + 1) : path;
            } catch (Exception ignored) {}
        }
        int slash = Math.max(raw.lastIndexOf('/'), raw.lastIndexOf('\\'));
        if (slash >= 0) raw = raw.substring(slash + 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (Character.isLetterOrDigit(c) || c == '.' || c == '_' || c == '-' || c == '+' || c == '(' || c == ')') out.append(c);
            else out.append('_');
        }
        String name = out.toString();
        while (name.startsWith(".")) name = name.substring(1);
        if (name.isEmpty()) name = "mod.jar";
        String lower = name.toLowerCase(Locale.ROOT);
        if (!lower.endsWith(".jar") && !lower.endsWith(".zip")) name += ".jar";
        return name;
    }

    static JSONArray listMods(Context context, String instance) {
        JSONArray arr = new JSONArray();
        File[] files = modsDir(context, instance).listFiles((d, n) ->
                !n.startsWith(".") && (n.toLowerCase(Locale.ROOT).endsWith(".jar") || n.toLowerCase(Locale.ROOT).endsWith(".zip")));
        if (files == null) return arr;
        java.util.Arrays.sort(files, (a, b) -> a.getName().compareToIgnoreCase(b.getName()));
        for (File f : files) if (f.isFile()) arr.put(f.getName());
        return arr;
    }

    // Installs a real mod JAR into the active instance's mods directory, either
    // by downloading its URL or by copying an already-downloaded local file.
    static JSONObject installMod(Context context, String instance, String url,
                                 String filename, String sourcePath) throws Exception {
        File dir = modsDir(context, instance);
        String name = cleanModName(filename, url);
        File dest = new File(dir, name);
        File tmp = new File(dir, "." + name + ".tmp");
        if (tmp.exists()) tmp.delete();
        try {
            if (sourcePath != null && !sourcePath.trim().isEmpty()) {
                File src = new File(sourcePath.trim());
                if (!src.isFile()) throw new IOException("mod file not found: " + src.getPath());
                try (InputStream in = new FileInputStream(src); OutputStream os = new FileOutputStream(tmp)) {
                    copy(in, os);
                }
            } else {
                if (url == null || !url.startsWith("http")) throw new IOException("missing mod download URL");
                fetch(url, tmp, "", 0);
            }
            try (FileInputStream in = new FileInputStream(tmp)) {
                if (in.read() != 'P' || in.read() != 'K') {
                    throw new IOException("downloaded file is not a valid JAR/ZIP");
                }
            }
            if (dest.exists() && !dest.delete()) throw new IOException("cannot replace existing mod " + name);
            if (!tmp.renameTo(dest)) throw new IOException("cannot install mod into " + dir.getAbsolutePath());
        } finally {
            if (tmp.exists()) tmp.delete();
        }
        JSONObject out = new JSONObject();
        out.put("ok", true);
        out.put("filename", name);
        out.put("dir", dir.getAbsolutePath());
        out.put("path", dest.getAbsolutePath());
        Log.i(TAG, "installed mod " + name + " -> " + dest.getAbsolutePath());
        return out;
    }

    static JSONObject removeMod(Context context, String instance, String filename) throws Exception {
        String name = cleanModName(filename, "");
        File f = new File(modsDir(context, instance), name);
        boolean ok = f.isFile() && f.delete();
        JSONObject out = new JSONObject();
        out.put("ok", ok);
        out.put("filename", name);
        return out;
    }

    static JSONObject createInstance(Context context, String name, String version, String loader) throws IOException, JSONException {
        File dir = instanceDir(context, name);
        // Carry the player's existing worlds over to the new instance so mods
        // apply to the world they were already playing.
        copyTreeIfEmpty(new File(root(context), "saves"), new File(dir, "saves"));
        File options = new File(root(context), "options.txt");
        File instOptions = new File(dir, "options.txt");
        if (options.isFile() && !instOptions.exists()) {
            try (InputStream in = new FileInputStream(options); OutputStream out = new FileOutputStream(instOptions)) {
                copy(in, out);
            }
        }
        JSONObject out = new JSONObject();
        out.put("ok", true);
        out.put("name", dir.getName());
        out.put("path", dir.getAbsolutePath());
        out.put("modsDir", new File(dir, "mods").getAbsolutePath());
        out.put("version", version == null ? "" : version);
        out.put("loader", loader == null ? "vanilla" : loader);
        Log.i(TAG, "created instance " + dir.getName() + " at " + dir.getAbsolutePath());
        return out;
    }

    // Delete an entire Minecraft instance directory (mods, saves, config, etc.).
    static JSONObject deleteInstance(Context context, String name) throws Exception {
        if (name == null || name.trim().isEmpty()) {
            throw new IllegalArgumentException("instance name is required");
        }
        File dir = instanceDir(context, name);
        if (!dir.exists()) {
            JSONObject out = new JSONObject();
            out.put("ok", false);
            out.put("error", "instance not found: " + name);
            return out;
        }
        deleteTree(dir);
        Log.i(TAG, "deleted instance " + dir.getName() + " at " + dir.getAbsolutePath());
        JSONObject out = new JSONObject();
        out.put("ok", true);
        out.put("name", dir.getName());
        return out;
    }

    private static void deleteTree(File dir) {
        if (dir == null || !dir.exists()) return;
        File[] kids = dir.listFiles();
        if (kids != null) {
            for (File kid : kids) {
                if (kid.isDirectory()) deleteTree(kid);
                else kid.delete();
            }
        }
        dir.delete();
    }

    private static void copyTreeIfEmpty(File src, File dst) throws IOException {
        if (src == null || !src.isDirectory() || dst == null) return;
        String[] existing = dst.list();
        if (existing != null && existing.length > 0) return;
        File[] kids = src.listFiles();
        if (kids == null) return;
        for (File kid : kids) {
            File target = new File(dst, kid.getName());
            if (kid.isDirectory()) {
                if (!target.exists()) target.mkdirs();
                copyTreeIfEmpty(kid, target);
            } else if (kid.isFile() && !target.exists()) {
                try (InputStream in = new FileInputStream(kid); OutputStream out = new FileOutputStream(target)) {
                    copy(in, out);
                }
            }
        }
    }

    // ---- status ----

    static String statusJson() {
        JSONObject o = new JSONObject();
        try {
            String curStage = stage;
            String curMsg = message;
            String curErr = lastError;
            if (!running && currentApp != null) {
                File f = new File(CapriEngine.workDir(currentApp), "last-launch-status.json");
                if (f.isFile()) {
                    JSONObject saved = new JSONObject(readText(f));
                    String sStage = saved.optString("stage", "");
                    if ("error".equals(sStage) || "closed".equals(sStage)) {
                        curStage = sStage;
                        curMsg = saved.optString("message", curMsg);
                        curErr = saved.optString("error", curErr);
                    }
                }
            }
            // CapriGameActivity runs in the :game process, so its progress and
        // "launched" / error transitions are shared through this small status
        // file rather than Java static fields, which are per-process.
        if (currentApp != null) {
            File shared = new File(CapriEngine.workDir(currentApp), "craft-status.json");
            if (shared.isFile()) {
                JSONObject f = new JSONObject(readText(shared));
                if (f.optLong("ts", 0) >= lastReportTs) {
                    curStage = f.optString("stage", curStage);
                    curMsg = f.optString("message", curMsg);
                    curErr = f.optString("error", curErr);
                    percent = f.optInt("percent", percent);
                    activeVersion = f.optString("version", activeVersion);
                }
            }
        }
                o.put("running", running);
            o.put("stage", curStage);
            o.put("message", curMsg);
            o.put("percent", percent);
            o.put("version", activeVersion);
            o.put("error", curErr);
            o.put("runtime", currentApp != null && CapriEngine.isRuntimeReady(currentApp));
        } catch (Exception ignored) { /* never fails for strings */ }
        return o.toString();
    }

    private static Context currentApp;

    // Lets a freshly started process read the status the previous run left on
    // disk (e.g. the exit code recorded by the JVM exit hook).
    static void attach(Context context) {
        if (context != null && currentApp == null) currentApp = context.getApplicationContext();
    }

    private static volatile long lastReportTs;

    static void report(Progress p, String st, int pct, String msg) {
        stage = st;
        percent = Math.max(0, Math.min(100, pct));
        message = msg;
        lastReportTs = System.currentTimeMillis();
        // CapriGameActivity runs in the :game process, so its progress and
        // "launched" / error transitions are shared through a small status file
        // instead of Java static fields, which are per-process.
        if (currentApp != null) {
            try {
                JSONObject o = new JSONObject();
                o.put("stage", stage);
                o.put("percent", percent);
                o.put("message", message == null ? "" : message);
                o.put("error", "error".equals(stage) ? (message == null ? "" : message) : lastError);
                o.put("version", activeVersion == null ? "" : activeVersion);
                o.put("ts", lastReportTs);
                File work = CapriEngine.workDir(currentApp);
                if (!work.exists()) work.mkdirs();
                writeText(new File(work, "craft-status.json"), o.toString());
            } catch (Exception ignored) { /* status is best effort */ }
        }
        if (p != null) p.on(st, percent, msg);
    }

    // One slice of the end-to-end install bar. Progress inside a slice comes
    // from real downloaded bytes (including parallel downloads), so the bar
    // moves continuously across runtime, client, libraries and assets instead
    // of jumping between coarse stage buckets.
    private static final class Band {
        private final String stage;
        private final String label;
        final double from;
        final double to;
        private final ConcurrentHashMap<String, long[]> items = new ConcurrentHashMap<>();
        private final AtomicLong lastReport = new AtomicLong();

        Band(String stage, String label, double from, double to) {
            this.stage = stage;
            this.label = label;
            this.from = from;
            this.to = to;
        }

        void update(String key, long done, long total) {
            items.put(key, new long[] { Math.max(0, done), Math.max(0, total) });
            tick(false);
        }

        void finish(String key) {
            long[] item = items.get(key);
            long total = item != null && item[1] > 0 ? item[1] : 0;
            items.put(key, new long[] { total, total });
            tick(true);
        }

        private void tick(boolean force) {
            long now = System.currentTimeMillis();
            long prev = lastReport.get();
            if (!force && now - prev < 200) return;
            if (!force && !lastReport.compareAndSet(prev, now)) return;
            if (force) lastReport.set(now);
            long done = 0;
            long total = 0;
            for (long[] item : items.values()) {
                done += item[0];
                total += item[1];
            }
            int pct = (int) Math.round(from + (to - from) * (total > 0 ? Math.min(1.0, (double) done / total) : 0));
            String msg = label;
            if (total > 0) {
                msg += "  " + (done / (1024L * 1024L)) + " / " + (total / (1024L * 1024L)) + " MB";
            }
            report(null, stage, pct, msg);
        }

        void done(String message) {
            report(null, stage, (int) Math.round(to), message);
        }
    }

    static void gameFinished(int code, String detail) {
        gameFinished(currentApp, code, detail);
    }

    static void gameFinished(Context context, int code, String detail) {
        if (context != null) currentApp = context.getApplicationContext();
        String st;
        String msg;
        String err;
        if (code == 0) {
            st = "closed";
            msg = "Minecraft closed";
            err = "";
        } else {
            st = "error";
            err = "Minecraft exited (" + code + "). " + detail;
            msg = err;
            lastError = err;
        }
        report(null, st, 100, msg);
        if (currentApp != null) {
            try {
                JSONObject o = new JSONObject();
                o.put("stage", st);
                o.put("message", msg);
                o.put("error", err);
                writeText(new File(CapriEngine.workDir(currentApp), "last-launch-status.json"), o.toString());
                if (code != 0) saveCrashReportToDownloads(currentApp);
            } catch (Exception ignored) {}
        }
    }

    static void clearLastLaunchStatus(Context context) {
        if (context == null) return;
        try {
            File work = CapriEngine.workDir(context);
            File f = new File(work, "last-launch-status.json");
            if (f.isFile()) f.delete();
            File shared = new File(work, "craft-status.json");
            if (shared.isFile()) shared.delete();
        } catch (Exception ignored) {}
    }

    static boolean isInstalled(Context context, String id) {
        if (id == null || id.isEmpty()) return false;
        File vdir = versionDir(context, id);
        File jar = new File(vdir, id + ".jar");
        if (!jar.isFile() || !new File(vdir, ".capri-installed").isFile()
                || !new File(vdir, id + ".json").isFile()) return false;
        // Validate the client JAR is a real ZIP/JAR (magic bytes PK\x03\x04)
        // so a partial/corrupt download doesn't look "installed".
        try (FileInputStream in = new FileInputStream(jar)) {
            int b0 = in.read();
            int b1 = in.read();
            int b2 = in.read();
            int b3 = in.read();
            if (b0 != 'P' || b1 != 'K' || b2 != 3 || b3 != 4) {
                Log.w(TAG, "client jar " + jar + " has invalid zip magic; treating as not installed");
                return false;
            }
        } catch (IOException err) {
            Log.w(TAG, "cannot read client jar " + jar, err);
            return false;
        }
        return true;
    }

    // ---- entry points ----

    // Starts installing (if needed) and launching a version. Returns a short
    // status token to the web UI; progress is read through statusJson().
    static String start(final Context context, final String version, final String username, final String server) {
        return start(context, version, username, server, "", "vanilla");
    }

    static String start(final Context context, final String version, final String username,
                        final String server, final String instance, final String loader) {
        final Context app = context.getApplicationContext();
        currentApp = app;
        final String id = (version == null || version.trim().isEmpty()) ? DEFAULT_VERSION : version.trim();
        if (!BUSY.compareAndSet(false, true)) return "err:busy";
        running = true;
        lastError = "";
        activeVersion = id;
        clearLastLaunchStatus(app);
        report(null, "starting", 1, "Starting Capri engine");
        Thread t = new Thread(() -> {
            try {
                if (isInstalled(app, id)) {
                    JSONObject v = new JSONObject(readText(new File(versionDir(app, id), id + ".json")));
                    int major = v.optInt("javaVersion", 21);
                    JSONObject jv = v.optJSONObject("javaVersion");
                    if (jv != null) major = jv.optInt("majorVersion", major);
                    major = CapriEngine.runtimeMajor(major);
                    ensureRuntime(app, major,
                            new Band("runtime", "Downloading Java " + major + " runtime", 2, 22),
                            new Band("runtime", "Unpacking Java " + major + " runtime", 22, 26));
                    report(null, "installed", 94, "Minecraft " + id + " is already installed");
                } else {
                    install(app, id, true);
                }
                report(null, "launch", 96, "Opening Minecraft " + id);
                launchGame(app, id, username, server, instance, loader);
                report(null, "launch", 97, "Minecraft is starting");
            } catch (Throwable err) {
                lastError = String.valueOf(err.getMessage() == null ? err : err.getMessage());
                Log.e(TAG, "start failed", err);
                report(null, "error", 100, lastError);
            } finally {
                running = false;
                BUSY.set(false);
            }
        }, "capri-craft-launch");
        t.start();
        return "ok:starting";
    }

    // Installs a version without launching it.
    static String installOnly(final Context context, final String version) {
        final Context app = context.getApplicationContext();
        currentApp = app;
        final String id = (version == null || version.trim().isEmpty()) ? DEFAULT_VERSION : version.trim();
        if (!BUSY.compareAndSet(false, true)) return "err:busy";
        running = true;
        lastError = "";
        activeVersion = id;
        report(null, "starting", 1, "Starting install");
        Thread t = new Thread(() -> {
            try {
                if (isInstalled(app, id)) {
                    report(null, "installed", 100, "Minecraft " + id + " is already installed");
                } else {
                    install(app, id, false);
                }
                report(null, "installed", 100, "Installed Minecraft " + id);
            } catch (Throwable err) {
                lastError = String.valueOf(err.getMessage() == null ? err : err.getMessage());
                Log.e(TAG, "install failed", err);
                report(null, "error", 100, lastError);
            } finally {
                running = false;
                BUSY.set(false);
            }
        }, "capri-craft-install");
        t.start();
        return "ok:starting";
    }

    // Reads the last crash report (jvm.log, hs_err, last-launch-status) so the
    // web UI can show it to the user.
    static String crashReport() {
        StringBuilder sb = new StringBuilder();
        if (currentApp == null) return "No context available.";
        try {
            File work = CapriEngine.workDir(currentApp);
            File status = new File(work, "last-launch-status.json");
            if (status.isFile()) {
                sb.append("=== last-launch-status.json ===\n");
                sb.append(readText(status)).append("\n\n");
            }
            File crashDir = new File(root(currentApp), "crash-reports");
            File[] crashes = crashDir.listFiles((d, name) -> name.endsWith(".txt"));
            if (crashes != null && crashes.length > 0) {
                File latestCrash = crashes[0];
                for (File f : crashes) if (f.lastModified() > latestCrash.lastModified()) latestCrash = f;
                sb.append("=== ").append(latestCrash.getName()).append(" (first 3000 chars) ===\n");
                String t = readText(latestCrash);
                if (t.length() > 3000) t = t.substring(0, 3000);
                sb.append(t).append("\n\n");
            }
            File jvmLog = new File(work, "jvm.log");
            if (jvmLog.isFile()) {
                sb.append("=== jvm.log (last 4000 chars) ===\n");
                String t = readText(jvmLog);
                if (t.length() > 4000) t = t.substring(t.length() - 4000);
                sb.append(t).append("\n\n");
            }
            File engine = CapriEngine.engineDir(currentApp);
            File[] hsErrs = engine.listFiles((d, name) -> name.startsWith("hs_err_"));
            if (hsErrs != null && hsErrs.length > 0) {
                File latest = hsErrs[0];
                for (File f : hsErrs) if (f.lastModified() > latest.lastModified()) latest = f;
                sb.append("=== ").append(latest.getName()).append(" (last 3000 chars) ===\n");
                String t = readText(latest);
                if (t.length() > 3000) t = t.substring(t.length() - 3000);
                sb.append(t);
            }
        } catch (Exception e) {
            sb.append("Error reading crash report: " + e.getMessage());
        }
        if (sb.length() == 0) return "No crash report found.";
        return sb.toString();
    }

    private static String sanitizeFilePart(String s, int maxLen) {
        if (s == null) return "unknown";
        String clean = s.replaceAll("[^A-Za-z0-9._-]+", "_").replaceAll("_+", "_").replaceAll("^_+|_+$", "");
        if (clean.isEmpty()) return "unknown";
        return clean.length() > maxLen ? clean.substring(0, maxLen) : clean;
    }

    private static String extractExactError(String report) {
        if (report == null || report.isEmpty()) return "unknown-error";
        String[] lines = report.split("\\r?\\n");
        for (String line : lines) {
            String t = line.trim();
            if (t.matches("^(java|javax|org|net|com)\\.[A-Za-z0-9_.$]*(Exception|Error):.*")) {
                return t;
            }
        }
        for (String line : lines) {
            String t = line.trim();
            if (t.startsWith("Description:") || t.startsWith("Caused by:")) {
                return t;
            }
        }
        for (String line : lines) {
            String t = line.trim();
            if (t.contains("Minecraft exited (")) return t;
        }
        return "unknown-error";
    }

    private static void postCrashReportAsync(final String uploadUrl, final String payloadJson) {
        if (uploadUrl == null || uploadUrl.isEmpty() || !uploadUrl.startsWith("http")) return;
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                byte[] body = payloadJson.getBytes(StandardCharsets.UTF_8);
                conn = (HttpURLConnection) new URL(uploadUrl).openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(10000);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                conn.setRequestProperty("User-Agent", USER_AGENT);
                try (OutputStream out = conn.getOutputStream()) {
                    out.write(body);
                    out.flush();
                }
                int code = conn.getResponseCode();
                Log.i(TAG, "crash report upload HTTP " + code);
            } catch (Exception e) {
                Log.w(TAG, "crash report upload failed: " + e.getMessage());
            } finally {
                if (conn != null) conn.disconnect();
            }
        }, "capri-crash-upload").start();
    }

    static String saveCrashReportToDownloads(Context context) {
        return saveCrashReportToDownloads(context, null);
    }

    static String saveCrashReportToDownloads(Context context, String uploadUrl) {
        Context app = context != null ? context.getApplicationContext() : currentApp;
        if (app == null) return "err:no_context";
        try {
            String report = crashReport();
            String manufacturer = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.trim();
            String model = Build.MODEL == null ? "Android" : Build.MODEL.trim();
            String phoneModel = (manufacturer.isEmpty() || model.toLowerCase(Locale.ROOT).startsWith(manufacturer.toLowerCase(Locale.ROOT)))
                    ? model : (manufacturer + " " + model);
            String appVersion = "unknown";
            try {
                appVersion = app.getPackageManager().getPackageInfo(app.getPackageName(), 0).versionName;
            } catch (Exception ignored) {}
            String abi = CapriEngine.abiTag();
            String exactError = extractExactError(report);
            String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new Date());
            String fileName = "Capri-Crash_"
                    + sanitizeFilePart(phoneModel, 32) + "_"
                    + sanitizeFilePart(exactError, 64) + "_"
                    + stamp + ".txt";

            String fullText = "=== Capri Android Crash Report ===\n"
                    + "Phone Model: " + phoneModel + " (" + Build.DEVICE + ")\n"
                    + "Android: " + Build.VERSION.RELEASE + " (SDK " + Build.VERSION.SDK_INT + ")\n"
                    + "ABI: " + abi + "\n"
                    + "App Version: " + appVersion + "\n"
                    + "Exact Error: " + exactError + "\n"
                    + "Saved At: " + stamp + "\n\n"
                    + report;

            if (uploadUrl != null && !uploadUrl.isEmpty()) {
                try {
                    JSONObject payload = new JSONObject();
                    payload.put("manufacturer", manufacturer);
                    payload.put("model", phoneModel);
                    payload.put("device", Build.DEVICE == null ? "" : Build.DEVICE);
                    payload.put("android", Build.VERSION.RELEASE == null ? "" : Build.VERSION.RELEASE);
                    payload.put("sdk", Build.VERSION.SDK_INT);
                    payload.put("abi", abi);
                    payload.put("appVersion", appVersion == null ? "" : appVersion);
                    payload.put("error", exactError);
                    payload.put("fileName", fileName);
                    payload.put("report", fullText);
                    postCrashReportAsync(uploadUrl, payload.toString());
                } catch (Exception ignored) {}
            }

            byte[] bytes = fullText.getBytes(StandardCharsets.UTF_8);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                cv.put(MediaStore.Downloads.MIME_TYPE, "text/plain");
                cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Capri/CrashReports");
                Uri uri = app.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (uri == null) return "err:mediastore";
                try (OutputStream out = app.getContentResolver().openOutputStream(uri)) {
                    if (out == null) return "err:stream";
                    out.write(bytes);
                    out.flush();
                }
                return "ok:Downloads/Capri/CrashReports/" + fileName;
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Capri/CrashReports");
                if (!dir.exists()) dir.mkdirs();
                File out = new File(dir, fileName);
                try (FileOutputStream fos = new FileOutputStream(out)) {
                    fos.write(bytes);
                    fos.flush();
                }
                return "ok:" + out.getAbsolutePath();
            }
        } catch (Exception e) {
            Log.e(TAG, "failed saving crash report", e);
            return "err:" + (e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    private static volatile JSONObject sSubstitutions = null;

    private static JSONObject loadSubstitutions(Context app) {
        if (sSubstitutions != null) return sSubstitutions;
        try (InputStream in = app.getAssets().open("substitutions.json")) {
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) baos.write(buf, 0, n);
            JSONObject rootObj = new JSONObject(baos.toString(StandardCharsets.UTF_8.name()));
            sSubstitutions = rootObj.optJSONObject("libraries");
            if (sSubstitutions == null) sSubstitutions = new JSONObject();
        } catch (Exception e) {
            Log.w(TAG, "could not load substitutions.json: " + e.getMessage());
            sSubstitutions = new JSONObject();
        }
        return sSubstitutions;
    }

    private static String androidNativeKey() {
        String abi = CapriEngine.abiTag();
        if ("arm64".equals(abi)) return "android-arm64";
        if ("arm".equals(abi)) return "android-arm";
        if ("x86".equals(abi)) return "android-x86";
        return "android-x86_64";
    }

    private static void extractNativeSos(File jarFile, File destDir) {
        if (jarFile == null || !jarFile.isFile()) return;
        if (!destDir.exists()) destDir.mkdirs();
        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(jarFile)))) {
            ZipEntry entry;
            byte[] buf = new byte[16384];
            while ((entry = zis.getNextEntry()) != null) {
                if (entry.isDirectory()) continue;
                String name = entry.getName();
                if (!name.endsWith(".so")) continue;
                int slash = name.lastIndexOf('/');
                String base = slash >= 0 ? name.substring(slash + 1) : name;
                File out = new File(destDir, base);
                File tmp = new File(destDir, base + ".tmp");
                try (FileOutputStream fos = new FileOutputStream(tmp)) {
                    int r;
                    while ((r = zis.read(buf)) != -1) fos.write(buf, 0, r);
                    fos.flush();
                }
                if (tmp.length() <= 0) {
                    tmp.delete();
                    Log.e(TAG, "extracted empty native " + base + " from " + jarFile.getName());
                    continue;
                }
                if (out.exists()) out.delete();
                if (!tmp.renameTo(out)) {
                    tmp.delete();
                    Log.e(TAG, "failed moving extracted native " + base + " into " + destDir.getAbsolutePath());
                    continue;
                }
                out.setReadable(true, false);
                out.setExecutable(true, false);
                Log.i(TAG, "extracted LWJGL3 native " + base + " (" + out.length() + " bytes) from " + jarFile.getName());
            }
        } catch (Exception e) {
            Log.e(TAG, "failed extracting natives from " + jarFile.getName() + ": " + e.getMessage());
        }
    }

    static String versionsJson() {
        JSONObject o = new JSONObject();
        try {
            File cached = new File(root(currentApp), "version_manifest_v2.json");
            if (cached.isFile()) {
                JSONObject manifest = new JSONObject(readText(cached));
                JSONArray out = new JSONArray();
                JSONArray versions = manifest.optJSONArray("versions");
                if (versions != null) {
                    for (int i = 0; i < versions.length() && i < 200; i++) {
                        JSONObject v = versions.getJSONObject(i);
                        out.put(v.optString("id"));
                    }
                }
                o.put("versions", out);
            }
        } catch (Exception err) {
            try { o.put("error", String.valueOf(err.getMessage())); } catch (Exception ignored) {}
        }
        return o.toString();
    }

    // ---- install pipeline ----

    private static void ensureRuntime(Context app, int major, Band dlBand, Band unpackBand) throws IOException {
        dlBand.done("Checking Java " + major + " runtime");
        if (CapriEngine.isRuntimeReady(app, major)) {
            dlBand.done("Java " + major + " runtime ready");
            unpackBand.done("Java " + major + " runtime ready");
            return;
        }
        CapriEngine.ensureRuntime(app, major, (st, done, total, known) -> {
            if (st.startsWith("download")) {
                if (known && total > 0) dlBand.update("runtime", done, total);
                else report(null, "runtime", (int) dlBand.from, "Downloading Java " + major + " runtime...");
            } else {
                unpackBand.done("Unpacking Java " + major + " runtime");
            }
        });
        dlBand.finish("runtime");
        unpackBand.done("Java " + major + " runtime ready");
    }

    static void install(Context app, String id, boolean forLaunch) throws Exception {
        report(null, "manifest", 1, "Reading Minecraft " + id + " metadata");
        JSONObject manifest = manifest(app);
        JSONArray versions = manifest.getJSONArray("versions");
        JSONObject entry = null;
        for (int i = 0; i < versions.length(); i++) {
            JSONObject v = versions.getJSONObject(i);
            if (id.equals(v.optString("id"))) { entry = v; break; }
        }
        if (entry == null) throw new IOException("Minecraft version not found: " + id);

        File vdir = versionDir(app, id);
        if (!vdir.exists() && !vdir.mkdirs()) throw new IOException("cannot create " + vdir);
        final Band metaBand = new Band("manifest", "Reading Minecraft " + id + " metadata", 1, 3);
        File vjsonFile = new File(vdir, id + ".json");
        final long vjsonSize = entry.optLong("size", 0);
        metaBand.update("version", 0, vjsonSize);
        fetch(entry.getString("url"), vjsonFile, entry.optString("sha1", ""), vjsonSize,
                (done, total, known) -> metaBand.update("version", done, known && total > 0 ? total : vjsonSize));
        metaBand.finish("version");
        JSONObject vjson = new JSONObject(readText(vjsonFile));
        JSONObject javaVersion = vjson.optJSONObject("javaVersion");
        int javaMajor = CapriEngine.runtimeMajor(javaVersion == null ? 21 : javaVersion.optInt("majorVersion", 21));
        ensureRuntime(app, javaMajor,
                new Band("runtime", "Downloading Java " + javaMajor + " runtime", 3, 22),
                new Band("runtime", "Unpacking Java " + javaMajor + " runtime", 22, 26));

        final Band clientBand = new Band("client", "Downloading Minecraft " + id + " client", 26, 48);
        JSONObject downloads = vjson.optJSONObject("downloads");
        JSONObject client = downloads == null ? null : downloads.optJSONObject("client");
        if (client == null) throw new IOException("version has no client download: " + id);
        final long clientSize = client.optLong("size", 0);
        clientBand.update("client", 0, clientSize);
        fetch(client.getString("url"), new File(vdir, id + ".jar"),
                client.optString("sha1", ""), clientSize,
                (done, total, known) -> clientBand.update("client", done, known && total > 0 ? total : clientSize));
        clientBand.finish("client");

        // Libraries: download every allowed artifact in parallel. Native jars
        // are skipped on purpose - Capri supplies its own Android native libs.
        final Band libBand = new Band("libraries", "Downloading libraries", 48, 62);
        File libDir = librariesDir(app);
        JSONArray libs = vjson.optJSONArray("libraries");
        final AtomicInteger libCount = new AtomicInteger();
        List<Future<?>> libTasks = new ArrayList<>();
        int threads = Math.min(8, Math.max(4, Runtime.getRuntime().availableProcessors()));
        ExecutorService libPool = Executors.newFixedThreadPool(threads);
        if (libs != null) {
            for (int i = 0; i < libs.length(); i++) {
                JSONObject lib = libs.getJSONObject(i);
                if (!rulesAllow(lib.optJSONArray("rules"))) continue;
                JSONObject dl = lib.optJSONObject("downloads");
                JSONObject art = dl == null ? null : dl.optJSONObject("artifact");
                String path;
                String url;
                String sha1 = "";
                long size = 0;
                if (art != null && art.optString("url", "").length() > 0) {
                    path = art.optString("path", mavenPath(lib.optString("name", "")));
                    url = art.getString("url");
                    sha1 = art.optString("sha1", "");
                    size = art.optLong("size", 0);
                } else if (lib.optString("name", "").length() > 0 && (dl == null || dl.has("classifiers") == false)) {
                    // Old-style library without downloads block: build Maven URL.
                    String name = lib.optString("name");
                    path = mavenPath(name);
                    url = "https://libraries.minecraft.net/" + path;
                } else {
                    continue;
                }
                if (path == null || path.isEmpty()) continue;
                final String key = path;
                final File dest = new File(libDir, path);
                final String downloadUrl = url;
                final String downloadSha1 = sha1;
                final long downloadSize = size;
                if (verify(dest, downloadSha1, downloadSize)) {
                    libBand.update(key, downloadSize, downloadSize);
                    libCount.incrementAndGet();
                    continue;
                }
                libBand.update(key, 0, downloadSize);
                libTasks.add(libPool.submit(() -> {
                    try {
                        fetch(downloadUrl, dest, downloadSha1, downloadSize,
                                (done, total, known) -> libBand.update(key, done, known && total > 0 ? total : downloadSize));
                        libBand.finish(key);
                        libCount.incrementAndGet();
                    } catch (Exception err) {
                        throw new RuntimeException(err);
                    }
                }));
            }
        }
        try {
            for (Future<?> task : libTasks) task.get();
        } catch (Exception err) {
            Throwable cause = err.getCause() != null ? err.getCause() : err;
            throw new IOException("library download failed: " + cause.getMessage());
        } finally {
            libPool.shutdownNow();
        }
        libBand.done("Libraries ready (" + libCount.get() + ")");

        // Assets index + objects.
        final Band indexBand = new Band("assets", "Reading asset index", 62, 64);
        JSONObject assetIndex = vjson.optJSONObject("assetIndex");
        if (assetIndex != null) {
            String indexId = assetIndex.optString("id", id);
            File indexFile = new File(new File(assetsDir(app), "indexes"), indexId + ".json");
            final long indexSize = assetIndex.optLong("size", 0);
            indexBand.update("index", 0, indexSize);
            fetch(assetIndex.getString("url"), indexFile, assetIndex.optString("sha1", ""), indexSize,
                    (done, total, known) -> indexBand.update("index", done, known && total > 0 ? total : indexSize));
            indexBand.finish("index");
            JSONObject index = new JSONObject(readText(indexFile));
            JSONObject objects = index.optJSONObject("objects");
            if (objects != null && objects.length() > 0) {
                downloadAssets(app, objects, new Band("assets", "Downloading assets", 64, 92));
                if (index.optBoolean("virtual", false)) {
                    populateVirtualAssets(app, indexId, objects);
                }
            }
        }
        indexBand.done("Assets ready");
        report(null, "installed", 94, "Installed Minecraft " + id);
        Log.i(TAG, "installed Minecraft " + id + " (" + libCount.get() + " libraries)");
        try {
            writeText(new File(vdir, ".capri-installed"), "1\n");
        } catch (IOException ignored) {}
    }

    private static void downloadAssets(Context app, JSONObject objects, Band band) throws Exception {
        final File objectsDir = new File(assetsDir(app), "objects");
        final int total = objects.length();
        final AtomicBoolean failed = new AtomicBoolean(false);
        int threads = Math.min(10, Math.max(4, Runtime.getRuntime().availableProcessors()));
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        List<Future<?>> futures = new ArrayList<>();
        try {
            java.util.Iterator<String> keys = objects.keys();
            while (keys.hasNext()) {
                final String name = keys.next();
                final JSONObject obj = objects.getJSONObject(name);
                final String hash = obj.optString("hash", "");
                final long size = obj.optLong("size", 0);
                if (hash.length() < 3) continue;
                final File target = new File(new File(objectsDir, hash.substring(0, 2)), hash);
                final String key = hash;
                if (verify(target, hash, size)) {
                    band.update(key, size, size);
                    continue;
                }
                band.update(key, 0, size);
                futures.add(pool.submit(() -> {
                    try {
                        fetch(RESOURCE_BASE + hash.substring(0, 2) + "/" + hash, target, hash, size,
                                (done, t, known) -> band.update(key, done, known && t > 0 ? t : size));
                        band.finish(key);
                    } catch (Exception err) {
                        failed.set(true);
                        throw new RuntimeException(err);
                    }
                }));
            }
            for (Future<?> f : futures) {
                try {
                    f.get();
                } catch (Exception err) {
                    Throwable cause = err.getCause() != null ? err.getCause() : err;
                    throw new IOException("asset download failed: " + cause.getMessage());
                }
            }
        } finally {
            pool.shutdownNow();
        }
        if (failed.get()) throw new IOException("some assets failed to download");
        band.done("Assets ready (" + total + ")");
    }

    private static void populateVirtualAssets(Context app, String indexId, JSONObject objects) throws Exception {
        File virtualRoot = new File(new File(assetsDir(app), "virtual"), indexId);
        File objectsDir = new File(assetsDir(app), "objects");
        java.util.Iterator<String> keys = objects.keys();
        while (keys.hasNext()) {
            String name = keys.next();
            String hash = objects.getJSONObject(name).optString("hash", "");
            if (hash.length() < 3) continue;
            File src = new File(new File(objectsDir, hash.substring(0, 2)), hash);
            File dst = new File(virtualRoot, name);
            if (dst.isFile() && dst.length() == src.length()) continue;
            File parent = dst.getParentFile();
            if (parent != null && !parent.exists()) parent.mkdirs();
            try (InputStream in = new FileInputStream(src); OutputStream out = new FileOutputStream(dst)) {
                copy(in, out);
            }
        }
    }

    private static JSONObject manifest(Context app) throws Exception {
        File cached = new File(root(app), "version_manifest_v2.json");
        if (!cached.isFile() || System.currentTimeMillis() - cached.lastModified() > 6L * 3600L * 1000L) {
            fetch(MANIFEST_URL, cached, "", 0);
        }
        return new JSONObject(readText(cached));
    }

    // ---- launch spec ----

    // Builds the JVM/program arguments for a version and opens Capri's game
    // surface. The game itself runs inside Capri's OpenJDK runtime.
    private static void launchGame(Context app, String id, String username, String server,
                                   String instance, String loader) throws Exception {
        File vdir = versionDir(app, id);
        if (!new File(vdir, id + ".json").isFile()) throw new IOException("version not installed: " + id);
        String name = sanitizeUsername(username);
        String serverAddr = server == null ? "" : server.trim();
        Intent i = new Intent(app, CapriGameActivity.class)
                .putExtra("version", id)
                .putExtra("username", name)
                .putExtra("server", serverAddr)
                .putExtra("instance", instance == null ? "" : instance.trim())
                .putExtra("loader", loader == null ? "" : loader.trim())
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        app.startActivity(i);
    }

    static JSONObject launchSpec(Context app, String id, String username, String server) throws Exception {
        return launchSpec(app, id, username, server, "", "vanilla");
    }

    static JSONObject launchSpec(Context app, String id, String username, String server,
                                 String instance, String loader) throws Exception {
        File vdir = versionDir(app, id);
        JSONObject v = new JSONObject(readText(new File(vdir, id + ".json")));
        boolean isLwjgl3 = false;

        // ---- Auto-select Fabric loader when mods are present but no loader chosen ----
        // Vanilla Minecraft does NOT scan the mods/ directory, so any mods installed
        // via Capri's Mods & Packs tab would be silently ignored. Detect mods in the
        // instance's mods folder and auto-switch to Fabric so they actually load.
        String l = loader == null ? "" : loader.trim().toLowerCase(Locale.ROOT);
        if (l.isEmpty() || "vanilla".equals(l)) {
            File modsDir = modsDir(app, instance);
            File[] modFiles = modsDir.listFiles((d, n) ->
                    !n.startsWith(".") && (n.toLowerCase(Locale.ROOT).endsWith(".jar") || n.toLowerCase(Locale.ROOT).endsWith(".zip")));
            if (modFiles != null && modFiles.length > 0) {
                loader = "fabric";
                l = "fabric";
                Log.i(TAG, "Auto-selected Fabric loader for instance '" + instance + "' because mods are present in mods/");
            }
        }
        JSONArray versionLibraries = v.optJSONArray("libraries");
        if (versionLibraries != null) {
            for (int i = 0; i < versionLibraries.length(); i++) {
                String library = versionLibraries.optJSONObject(i) == null
                        ? "" : versionLibraries.optJSONObject(i).optString("name", "");
                if (library.startsWith("org.lwjgl:lwjgl-glfw:")
                        || library.startsWith("org.lwjgl:lwjgl-opengl:")
                        || library.startsWith("org.lwjgl:lwjgl-openal:")
                        || library.startsWith("org.lwjgl:lwjgl-stb:")) {
                    isLwjgl3 = true;
                    break;
                }
            }
        }
        File libDir = librariesDir(app);
        File assets = assetsDir(app);
        String nativesDir = app.getApplicationInfo().nativeLibraryDir;
        String name = sanitizeUsername(username);
        seedMojoDefaults(app);
        File gameDir = instanceDir(app, instance);

        // Classpath: our Android bridge first, then libraries, then the client.
        StringBuilder cp = new StringBuilder();
        File engineJar = new File(CapriEngine.engineDir(app), "capri-probe.jar");
        if (engineJar.isFile()) cp.append(engineJar.getAbsolutePath()).append(File.pathSeparator);
        File glfwBridgeJar = new File(CapriEngine.engineDir(app), "capri-glfw-bridge.jar");
        if (glfwBridgeJar.isFile()) cp.append(glfwBridgeJar.getAbsolutePath()).append(File.pathSeparator);
        if (!isLwjgl3) {
            File patchJar = new File(CapriEngine.engineDir(app), "capri-lwjgl-android.jar");
            if (patchJar.isFile()) cp.append(patchJar.getAbsolutePath()).append(File.pathSeparator);
        }
        File lwjglNativesDir = new File(root(app), "lwjgl3-natives-" + id);
        if (isLwjgl3 && !lwjglNativesDir.exists()) lwjglNativesDir.mkdirs();
        JSONObject subs = isLwjgl3 ? loadSubstitutions(app) : null;
        String nativeKey = androidNativeKey();
        JSONArray libs = v.optJSONArray("libraries");
        String lwjglVersion = null;
        if (libs != null) {
            for (int i = 0; i < libs.length(); i++) {
                JSONObject lib = libs.getJSONObject(i);
                String lname = lib.optString("name", "");
                if (isLwjgl3 && lwjglVersion == null && lname.startsWith("org.lwjgl:lwjgl:")) {
                    String[] parts = lname.split(":");
                    if (parts.length >= 3 && !parts[2].isEmpty()) lwjglVersion = parts[2];
                }
                if (!rulesAllow(lib.optJSONArray("rules"))) continue;
                // Desktop LWJGL2 jars conflict with Capri's Android LWJGL2 layer.
                if (!isLwjgl3 && (lname.startsWith("org.lwjgl.lwjgl:lwjgl") || lname.startsWith("org.lwjgl.lwjgl:lwjgl_util") || lname.startsWith("org.lwjgl.lwjgl:lwjgl-platform"))) continue;
                if (isLwjgl3 && subs != null && subs.has(lname)) {
                    JSONObject subLib = subs.optJSONObject(lname);
                    if (subLib == null || subLib.optBoolean("skip", false)) continue;
                    JSONObject sdl = subLib.optJSONObject("downloads");
                    if (sdl != null) {
                        JSONObject sart = sdl.optJSONObject("artifact");
                        if (sart != null && sart.optString("url", "").length() > 0) {
                            String spath = sart.optString("path", mavenPath(lname));
                            if (spath != null) {
                                File sf = new File(libDir, spath);
                                try {
                                    fetch(sart.getString("url"), sf, sart.optString("sha1", ""), sart.optLong("size", 0));
                                } catch (Exception err) {
                                    Log.w(TAG, "LWJGL3 sub artifact fetch failed for " + lname + ": " + err.getMessage());
                                }
                                if (sf.isFile()) cp.append(sf.getAbsolutePath()).append(File.pathSeparator);
                            }
                        }
                        JSONObject snatives = subLib.optJSONObject("natives");
                        JSONObject sclassifiers = sdl.optJSONObject("classifiers");
                        if (snatives != null && sclassifiers != null) {
                            String cls = snatives.optString(nativeKey, "");
                            JSONObject nobj = cls.isEmpty() ? null : sclassifiers.optJSONObject(cls);
                            if (nobj != null && nobj.optString("url", "").length() > 0) {
                                String npath = nobj.optString("path", "");
                                if (!npath.isEmpty()) {
                                    File nf = new File(libDir, npath);
                                    try {
                                        fetch(nobj.getString("url"), nf, nobj.optString("sha1", ""), nobj.optLong("size", 0));
                                    } catch (Exception err) {
                                        Log.w(TAG, "LWJGL3 sub native fetch failed for " + lname + ": " + err.getMessage());
                                    }
                                    if (nf.isFile()) {
                                        extractNativeSos(nf, lwjglNativesDir);
                                    }
                                }
                            }
                        }
                        continue;
                    }
                }
                JSONObject dl = lib.optJSONObject("downloads");
                JSONObject art = dl == null ? null : dl.optJSONObject("artifact");
                String path = null;
                if (art != null && art.optString("url", "").length() > 0) {
                    path = art.optString("path", mavenPath(lname));
                } else if (lname.length() > 0 && (dl == null || !dl.has("classifiers"))) {
                    path = mavenPath(lname);
                }
                if (path == null) continue;
                // Desktop glibc LWJGL3 natives jars on the classpath cause LWJGL to
                // extract and dlopen them instead of our Android-bionic natives.
                String lower = (lname + " " + path).toLowerCase(java.util.Locale.ROOT);
                if (isLwjgl3 && (lower.contains("natives-") || lower.endsWith("-natives"))) continue;
                File f = new File(libDir, path);
                if (f.isFile()) cp.append(f.getAbsolutePath()).append(File.pathSeparator);
            }
        }
        // Guarantee core Android-bionic liblwjgl.so is present in lwjglNativesDir
        // even if Mojang's version JSON only listed it under a skipped classifier or rule.
        if (isLwjgl3 && subs != null && !new File(lwjglNativesDir, "liblwjgl.so").isFile()) {
            String coreKey = lwjglVersion != null ? ("org.lwjgl:lwjgl:" + lwjglVersion) : "org.lwjgl:lwjgl:3.4.1";
            if (!subs.has(coreKey)) coreKey = "org.lwjgl:lwjgl:3.4.1";
            JSONObject coreSub = subs.optJSONObject(coreKey);
            if (coreSub != null) {
                JSONObject sdl = coreSub.optJSONObject("downloads");
                JSONObject snatives = coreSub.optJSONObject("natives");
                JSONObject sclassifiers = sdl == null ? null : sdl.optJSONObject("classifiers");
                if (sdl != null) {
                    JSONObject sart = sdl.optJSONObject("artifact");
                    if (sart != null && sart.optString("url", "").length() > 0) {
                        String spath = sart.optString("path", mavenPath(coreKey));
                        if (spath != null) {
                            File sf = new File(libDir, spath);
                            fetch(sart.getString("url"), sf, sart.optString("sha1", ""), sart.optLong("size", 0));
                            if (sf.isFile()) cp.append(sf.getAbsolutePath()).append(File.pathSeparator);
                        }
                    }
                }
                if (snatives != null && sclassifiers != null) {
                    String cls = snatives.optString(nativeKey, "");
                    JSONObject nobj = cls.isEmpty() ? null : sclassifiers.optJSONObject(cls);
                    if (nobj != null && nobj.optString("url", "").length() > 0) {
                        String npath = nobj.optString("path", "");
                        if (!npath.isEmpty()) {
                            File nf = new File(libDir, npath);
                            fetch(nobj.getString("url"), nf, nobj.optString("sha1", ""), nobj.optLong("size", 0));
                            if (nf.isFile()) {
                                extractNativeSos(nf, lwjglNativesDir);
                            }
                        }
                    }
                }
            }
            if (!new File(lwjglNativesDir, "liblwjgl.so").isFile()) {
                throw new IOException("Could not extract Android liblwjgl.so for " + coreKey + " (" + nativeKey + ") into " + lwjglNativesDir.getAbsolutePath());
            }
        }
        File clientJar = new File(vdir, id + ".jar");
        if (clientJar.isFile()) cp.append(clientJar.getAbsolutePath());

        String assetIndexId = id;
        JSONObject ai = v.optJSONObject("assetIndex");
        if (ai != null) assetIndexId = ai.optString("id", id);
        String uuid = offlineUuid(name);
        String versionType = v.optString("type", "release");
        int ramMb = recommendedRam(app);

        java.util.Map<String, String> sub = new java.util.HashMap<>();
        sub.put("auth_player_name", name);
        sub.put("version_name", id);
        sub.put("game_directory", gameDir.getAbsolutePath());
        sub.put("assets_root", assets.getAbsolutePath());
        sub.put("game_assets", assets.getAbsolutePath());
        sub.put("assets_index_name", assetIndexId);
        sub.put("auth_uuid", uuid);
        sub.put("auth_access_token", "0");
        sub.put("auth_session", "0");
        sub.put("clientid", "");
        sub.put("auth_xuid", "");
        sub.put("user_type", "legacy");
        sub.put("user_properties", "{}");
        sub.put("version_type", versionType);
        sub.put("natives_directory", nativesDir);
        sub.put("launcher_name", "Capri");
        sub.put("launcher_version", "1");
        sub.put("classpath", cp.toString());
        sub.put("classpath_separator", File.pathSeparator);
        sub.put("library_directory", libDir.getAbsolutePath());
        sub.put("resolution_width", "0");
        sub.put("resolution_height", "0");
        sub.put("quickPlayPath", "");
        sub.put("quickPlaySingleplayer", "");
        sub.put("quickPlayMultiplayer", "");
        sub.put("quickPlayRealms", "");

        List<String> jvm = new ArrayList<>();
        List<String> game = new ArrayList<>();
        boolean hasLibPathArg = false;

        if (v.has("arguments")) {
            JSONObject args = v.getJSONObject("arguments");
            JSONArray jarr = args.optJSONArray("jvm");
            if (jarr != null) {
                List<String> expanded = expandArgs(jarr, sub, false);
                boolean skipClasspathValue = false;
                for (String a : expanded) {
                    if (skipClasspathValue) { skipClasspathValue = false; continue; }
                    if (a.equals("-cp") || a.equals("-classpath")) { skipClasspathValue = true; continue; }
                    if (a.startsWith("-Djava.class.path=")) continue;
                    if (a.startsWith("-Djava.library.path=")) hasLibPathArg = true;
                    // Drop JVM options this Android OpenJDK build does not recognize.
                    // Minecraft 26.2's manifest injects --sun-misc-unsafe-memory-access=allow
                    // which older HotSpot builds reject as unrecognized (fatal on first JNI_CreateJavaVM attempt).
                    if (a.startsWith("--sun-misc-unsafe-memory-access=")) continue;
                    if (a.startsWith("--enable-native-access=")) continue;
                    // Mojang injects these pointing into natives_directory (read-only app lib dir).
                    // We set writable tmpDir equivalents below.
                    if (a.startsWith("-Djna.tmpdir=")) continue;
                    if (a.startsWith("-Dorg.lwjgl.system.SharedLibraryExtractPath=")) continue;
                    if (a.startsWith("-Dio.netty.native.workdir=")) continue;
                    jvm.add(a);
                }
            }
            JSONArray garr = args.optJSONArray("game");
            if (garr != null) game.addAll(expandArgs(garr, sub, false));
        } else {
            String legacy = v.optString("minecraftArguments", "");
            for (String a : legacy.split(" +")) {
                if (!a.isEmpty()) game.add(substitute(a, sub));
            }
        }

        if (!hasLibPathArg) {
            jvm.add("-Djava.library.path=" + nativesDir);
        }
        File tmpDir = new File(root(app), "tmp");
        if (!tmpDir.exists()) tmpDir.mkdirs();
        if (isLwjgl3) {
            // Do NOT point LWJGL 3 at nativeLibraryDir: that directory holds the
            // LWJGL 2 liblwjgl.so shim, whose JNI_OnLoad crashes LWJGL 3 with
            // NoSuchMethodError: getPointer. Instead point it at lwjglNativesDir
            // containing the Android-bionic .so files extracted from Mojo's
            // substitutions.json jars, and pass full paths for bundled GLFW/GL4ES/OpenAL/FreeType.
            verifyLwjgl3Natives(new File(nativesDir), lwjglNativesDir, CapriEngine.abiTag());
            jvm.add("-Dorg.lwjgl.librarypath=" + lwjglNativesDir.getAbsolutePath());
            jvm.add("-Dorg.lwjgl.system.SharedLibraryExtractPath=" + tmpDir.getAbsolutePath());
            jvm.add("-Dorg.lwjgl.util.Debug=true");
            jvm.add("-Dorg.lwjgl.util.DebugLoader=true");
            jvm.add("-Dorg.lwjgl.glfw.libname=libglfw.so");
            // Prefer libmobileglues.so (full OpenGL 3.3+/4.x & GLSL 330-460 -> GLES 3.x
            // translator required by Minecraft 26.2 Blaze3D), falling back to our wrapper/GL4ES.
            String openglLib = new File(nativesDir, "libmobileglues.so").isFile()
                    ? "libmobileglues.so"
                    : (new File(nativesDir, "libcapri_gl3.so").isFile()
                            ? "libcapri_gl3.so"
                            : (new File(nativesDir, "libglshim.so").isFile() ? "libglshim.so" : "libgl4es_114.so"));
            jvm.add("-Dorg.lwjgl.opengl.libname=" + openglLib);
            jvm.add("-Dorg.lwjgl.openal.libname=libopenal.so");
            jvm.add("-Dorg.lwjgl.freetype.libname=libfreetype.so");
        } else {
            jvm.add("-Dorg.lwjgl.librarypath=" + nativesDir);
            if (new File(nativesDir, "libgl4es_114.so").isFile()) {
                // Prefer libmobileglues.so (full OpenGL 3.3+/4.x & GLSL 330-460 -> GLES 3.x
            // translator required by Minecraft 26.2 Blaze3D), falling back to our wrapper/GL4ES.
            String openglLib = new File(nativesDir, "libmobileglues.so").isFile()
                    ? "libmobileglues.so"
                    : (new File(nativesDir, "libcapri_gl3.so").isFile()
                            ? "libcapri_gl3.so"
                            : (new File(nativesDir, "libglshim.so").isFile() ? "libglshim.so" : "libgl4es_114.so"));
            jvm.add("-Dorg.lwjgl.opengl.libname=" + openglLib);
            }
        }
        jvm.add("-Dlog4j2.formatMsgNoLookups=true");
        jvm.add("-Duser.home=" + root(app).getAbsolutePath());
        jvm.add("-Dminecraft.launcher.brand=Capri");
        jvm.add("-Dminecraft.launcher.version=1");
        jvm.add("-Djava.awt.headless=true");
        jvm.add("-Dfile.encoding=UTF-8");
        jvm.add("-Djava.io.tmpdir=" + tmpDir.getAbsolutePath());
        // JNA: allow loading the bundled Android libjnidispatch.so from nativeLibraryDir
        // instead of forcing extraction of a desktop glibc .so from the JAR.
        jvm.add("-Djna.nosys=false");
        jvm.add("-Djna.nounpack=true");
        jvm.add("-Djna.debug_load=true");
        jvm.add("-Djna.library.path=" + nativesDir);
        jvm.add("-Djna.tmpdir=" + tmpDir.getAbsolutePath());
        jvm.add("-Djna.boot.library.path=" + nativesDir);
        jvm.add("-Dio.netty.native.workdir=" + tmpDir.getAbsolutePath());
        // OSHI: disable Linux procfs-based hardware detection that needs JNA.
        jvm.add("-Doshi.os.linux.procfs.disabled=true");
        jvm.add("-Xmx" + ramMb + "m");
        jvm.add("-Xms256m");
        jvm.add("-Xrs");
        // JNI_CreateJavaVM needs the single-token '=' form (space-separated
        // --add-opens is rejected as an unrecognized option).
        jvm.add("--add-opens=java.base/java.lang=ALL-UNNAMED");
        jvm.add("--add-opens=java.base/java.util=ALL-UNNAMED");
        jvm.add("--add-opens=java.base/java.nio=ALL-UNNAMED");
        jvm.add("--add-opens=java.base/sun.nio.ch=ALL-UNNAMED");
        jvm.add("--add-opens=java.base/java.lang.reflect=ALL-UNNAMED");
        String serverAddr = server == null ? "" : server.trim();
        if (!serverAddr.isEmpty()) {
            String host = serverAddr;
            int port = 25565;
            int colon = serverAddr.lastIndexOf(':');
            if (colon > 0 && colon < serverAddr.length() - 1) {
                try {
                    port = Integer.parseInt(serverAddr.substring(colon + 1));
                    host = serverAddr.substring(0, colon);
                } catch (NumberFormatException ignored) { /* keep whole string */ }
            }
            game.add("--server");
            game.add(host);
            game.add("--port");
            game.add(String.valueOf(port));
        }

        // Add client jar from version directory (install() downloads it to versionDir/id.jar)
        File cj = new File(vdir, id + ".jar");
        if (!cj.isFile()) {
            // Fallback: find any .jar in the version dir
            File[] jarFiles = vdir.listFiles((dir, nm) -> nm.endsWith(".jar"));
            if (jarFiles != null && jarFiles.length > 0) cj = jarFiles[0];
        }
        if (cj.isFile() && !cp.toString().contains(cj.getAbsolutePath())) {
            if (cp.length() > 0) cp.append(File.pathSeparatorChar);
            cp.append(cj.getAbsolutePath());
        }
        // Add any client jar found under libraries/net/minecraft/client/ (fallback for
        // versions whose download path differs from the artifact Maven path)
        File mcClientDir = new File(libDir, "net/minecraft/client");
        if (mcClientDir.isDirectory()) {
            File[] mcJars = mcClientDir.listFiles((dir, nm) -> nm.endsWith(".jar"));
            if (mcJars != null) {
                for (File mcJar : mcJars) {
                    if (mcJar.isFile() && !cp.toString().contains(mcJar.getAbsolutePath())) {
                        if (cp.length() > 0) cp.append(File.pathSeparatorChar);
                        cp.append(mcJar.getAbsolutePath());
                    }
                }
            }
        }
        // ---- Diagnostics: validate client JAR before falling back to recursive scan ----
        String mainClass = v.optString("mainClass", "net.minecraft.client.main.Main");
        String mainClassPath = mainClass.replace('.', '/') + ".class";
        boolean clientJarValid = false;
        if (cj.isFile()) {
            try (ZipFile zf = new ZipFile(cj)) {
                ZipEntry mainEntry = zf.getEntry(mainClassPath);
                clientJarValid = mainEntry != null;
                if (!clientJarValid) {
                    Log.w(TAG, "client jar " + cj.getAbsolutePath() + " missing " + mainClassPath);
                } else {
                    Log.i(TAG, "client jar " + cj.getAbsolutePath() + " OK (" + cj.length() + " bytes), contains " + mainClassPath);
                }
            } catch (IOException err) {
                Log.w(TAG, "cannot read client jar " + cj.getAbsolutePath(), err);
            }
        } else {
            Log.w(TAG, "client jar not found at " + cj.getAbsolutePath());
        }
        // Only run the recursive libraries scan when the client jar is missing/invalid;
        // scanning unconditionally pulls conflicting older versions (gson/guava/authlib/lwjgl/x86_64 netty)
        // onto the classpath and breaks Minecraft startup.
        if (!clientJarValid) {
            addJarsRecursive(cp, libDir, isLwjgl3);
        }
        // Log the full resolved classpath for diagnosis.
        String cpStr = cp.toString();
        Log.i(TAG, "launchSpec version=" + id + " mainClass=" + mainClass + " classpath=" + cpStr);
        if (!clientJarValid) {
            Log.w(TAG, "WARNING: client JAR does not contain " + mainClass + "; Minecraft will fail with ClassNotFoundException");
        }

        // Apply the selected mod loader (Fabric / Quilt / legacy Forge) so mods
        // placed in the instance's mods folder are actually loaded by Minecraft.
        String loaderMainClass = applyModLoader(app, id, loader, cp, jvm, game);
        if (loaderMainClass != null && !loaderMainClass.isEmpty()) mainClass = loaderMainClass;
        sub.put("classpath", cp.toString());

        JSONObject out = new JSONObject();
        out.put("mainClass", mainClass);
        out.put("classpath", cpStr);
        out.put("jvm", new JSONArray(jvm));
        out.put("game", new JSONArray(game));
        out.put("version", id);
        out.put("username", name);
        out.put("isLwjgl3", isLwjgl3);
        out.put("clientJarValid", clientJarValid);
        JSONObject javaVersion = v.optJSONObject("javaVersion");
        out.put("javaMajorVersion", CapriEngine.runtimeMajor(javaVersion == null ? 21 : javaVersion.optInt("majorVersion", 21)));
        return out;
    }

    private static void verifyLwjgl3Natives(File nativeDir, File lwjglNativesDir, String abiTag) throws IOException {
        String[] requiredBundled = new String[] {
            "libglfw.so",
            "libopenal.so",
            "libgl4es_114.so",
            "libfreetype.so"
        };
        String[] requiredExtracted = new String[] {
            "liblwjgl.so",
            "liblwjgl_opengl.so",
            "liblwjgl_stb.so",
            "liblwjgl_tinyfd.so"
        };
        List<String> problems = new ArrayList<>();
        StringBuilder diag = new StringBuilder();
        diag.append("LWJGL3 native check | SDK=").append(Build.VERSION.SDK_INT)
            .append(" ABI=").append(abiTag)
            .append(" nativeDir=").append(nativeDir.getAbsolutePath())
            .append(" (dir=").append(nativeDir.isDirectory()).append(", read=").append(nativeDir.canRead()).append(")")
            .append(" lwjglDir=").append(lwjglNativesDir.getAbsolutePath())
            .append(" (dir=").append(lwjglNativesDir.isDirectory()).append(", read=").append(lwjglNativesDir.canRead()).append(")");
        if (!nativeDir.isDirectory() || !nativeDir.canRead()) {
            problems.add("nativeLibraryDir inaccessible: " + nativeDir.getAbsolutePath());
        }
        if (!lwjglNativesDir.isDirectory() || !lwjglNativesDir.canRead()) {
            problems.add("lwjglNativesDir inaccessible: " + lwjglNativesDir.getAbsolutePath());
        }
        for (String name : requiredBundled) {
            File f = new File(nativeDir, name);
            String err = verifyElfMatchesAbi(f, abiTag);
            if (err != null) {
                problems.add(name + " (bundled): " + err);
                diag.append("\n  MISSING/BAD ").append(f.getAbsolutePath()).append(" -> ").append(err);
            } else {
                diag.append("\n  OK ").append(f.getAbsolutePath()).append(" (").append(f.length()).append(" bytes)");
            }
        }
        for (String name : requiredExtracted) {
            File f = new File(lwjglNativesDir, name);
            String err = verifyElfMatchesAbi(f, abiTag);
            if (err != null) {
                problems.add(name + " (extracted): " + err);
                diag.append("\n  MISSING/BAD ").append(f.getAbsolutePath()).append(" -> ").append(err);
            } else {
                diag.append("\n  OK ").append(f.getAbsolutePath()).append(" (").append(f.length()).append(" bytes)");
            }
        }
        if (!problems.isEmpty()) {
            Log.e(TAG, diag.toString());
            StringBuilder msg = new StringBuilder("Missing or incompatible Android native libraries (ABI=")
                .append(abiTag).append(", Android SDK=").append(Build.VERSION.SDK_INT).append("): ");
            for (int i = 0; i < problems.size(); i++) {
                if (i > 0) msg.append("; ");
                msg.append(problems.get(i));
            }
            throw new IOException(msg.toString());
        }
        Log.i(TAG, diag.toString());
    }

    private static String verifyElfMatchesAbi(File soFile, String abiTag) {
        if (!soFile.isFile()) return "file not found";
        if (!soFile.canRead()) return "not readable";
        if (soFile.length() < 20) return "file too small (" + soFile.length() + " bytes)";
        byte[] hdr = new byte[20];
        try (FileInputStream in = new FileInputStream(soFile)) {
            int read = 0;
            while (read < hdr.length) {
                int n = in.read(hdr, read, hdr.length - read);
                if (n < 0) break;
                read += n;
            }
            if (read < hdr.length) return "truncated ELF header";
        } catch (IOException e) {
            return "read error: " + e.getMessage();
        }
        if (hdr[0] != 0x7f || hdr[1] != 'E' || hdr[2] != 'L' || hdr[3] != 'F') {
            return "not an ELF binary";
        }
        int eiClass = hdr[4] & 0xff; // 1=ELF32, 2=ELF64
        int eMachine = (hdr[18] & 0xff) | ((hdr[19] & 0xff) << 8);
        if ("arm64".equals(abiTag) && (eiClass != 2 || eMachine != 0xb7)) {
            return "ABI mismatch (expected ELF64 AArch64, got class=" + eiClass + " machine=0x" + Integer.toHexString(eMachine) + ")";
        }
        if ("arm".equals(abiTag) && (eiClass != 1 || eMachine != 0x28)) {
            return "ABI mismatch (expected ELF32 ARM, got class=" + eiClass + " machine=0x" + Integer.toHexString(eMachine) + ")";
        }
        if ("x86".equals(abiTag) && (eiClass != 1 || eMachine != 0x03)) {
            return "ABI mismatch (expected ELF32 x86, got class=" + eiClass + " machine=0x" + Integer.toHexString(eMachine) + ")";
        }
        if ("x86_64".equals(abiTag) && (eiClass != 2 || eMachine != 0x3e)) {
            return "ABI mismatch (expected ELF64 x86_64, got class=" + eiClass + " machine=0x" + Integer.toHexString(eMachine) + ")";
        }
        return null;
    }

    private static List<String> expandArgs(JSONArray arr, java.util.Map<String, String> sub, boolean features) {
        List<String> out = new ArrayList<>();
        for (int i = 0; i < arr.length(); i++) {
            Object item = arr.opt(i);
            if (item instanceof String) {
                out.add(substitute((String) item, sub));
            } else if (item instanceof JSONObject) {
                JSONObject obj = (JSONObject) item;
                if (!rulesAllow(obj.optJSONArray("rules"))) continue;
                JSONArray value = obj.optJSONArray("value");
                if (value != null) {
                    for (int j = 0; j < value.length(); j++) {
                        out.add(substitute(value.optString(j), sub));
                    }
                } else if (obj.has("value")) {
                    out.add(substitute(obj.optString("value"), sub));
                }
            }
        }
        return out;
    }

    private static String substitute(String s, java.util.Map<String, String> sub) {
        String out = s;
        for (java.util.Map.Entry<String, String> e : sub.entrySet()) {
            out = out.replace("${" + e.getKey() + "}", e.getValue());
        }
        return out;
    }

    // ---- rules ----

    static boolean rulesAllow(JSONArray rules) {
        if (rules == null) return true;
        boolean allow = false;
        for (int i = 0; i < rules.length(); i++) {
            JSONObject rule = rules.optJSONObject(i);
            if (rule == null) continue;
            boolean match = true;
            JSONObject os = rule.optJSONObject("os");
            if (os != null) {
                String osName = os.optString("name", "");
                if (osName.length() > 0 && !osName.equals("linux")) match = false;
                String arch = os.optString("arch", "");
                if (match && arch.length() > 0) {
                    String javaArch = CapriEngine.abiTag();
                    String want;
                    if (arch.equals("x86")) want = "x86";
                    else if (arch.equals("arm")) want = "arm";
                    else want = javaArch; // aarch64 / amd64 / x86_64
                    if (arch.equals("x86") && !javaArch.equals("x86")) match = false;
                    else if (arch.equals("arm") && !javaArch.equals("arm")) match = false;
                    else if (!arch.equals("x86") && !arch.equals("arm")) {
                        boolean isArm64 = javaArch.equals("arm64");
                        boolean isX64 = javaArch.equals("x86_64");
                        if (arch.equals("aarch64") || arch.equals("arm64")) match = isArm64;
                        else if (arch.equals("amd64") || arch.equals("x86_64")) match = isX64;
                    }
                }
                // "os.version" regex is ignored (Android version is not a desktop kernel).
            }
            // Mojang version JSON stores "features" as a JSONObject, e.g.
            // {"is_quick_play_singleplayer": true}. Capri enables no optional
            // launcher features, so any rule requiring one must be skipped -
            // otherwise modern versions receive multiple --quickPlay* flags and
            // Minecraft aborts with "Only one quick play option can be specified".
            Object features = rule.opt("features");
            if (features instanceof JSONObject) {
                JSONObject feats = (JSONObject) features;
                java.util.Iterator<String> keys = feats.keys();
                while (keys.hasNext()) {
                    if (feats.optBoolean(keys.next(), false)) match = false;
                }
            } else if (features instanceof JSONArray) {
                JSONArray feats = (JSONArray) features;
                for (int k = 0; k < feats.length(); k++) {
                    if (feats.optBoolean(k, false)) match = false;
                }
            }
            if (!match) continue;
            String action = rule.optString("action", "allow");
            allow = "allow".equals(action);
        }
        return allow;
    }

    private static String mavenPath(String name) {
        if (name == null) return null;
        String[] p = name.split(":");
        if (p.length < 3) return null;
        String group = p[0].replace('.', '/');
        String artifact = p[1];
        String version = p[2];
        String classifier = p.length > 3 ? "-" + p[3] : "";
        return group + "/" + artifact + "/" + version + "/" + artifact + "-" + version + classifier + ".jar";
    }

    private static void addJarsRecursive(StringBuilder cp, File dir, boolean skipNatives) {
        if (dir == null || !dir.isDirectory()) return;
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            if (f.isDirectory()) {
                addJarsRecursive(cp, f, skipNatives);
            } else if (f.getName().endsWith(".jar") && f.isFile()) {
                String nm = f.getName().toLowerCase(java.util.Locale.ROOT);
                if (skipNatives && (nm.contains("natives-") || nm.contains("-natives"))) continue;
                String path = f.getAbsolutePath();
                if (!cp.toString().contains(path)) {
                    if (cp.length() > 0) cp.append(File.pathSeparatorChar);
                    cp.append(path);
                }
            }
        }
    }

    private static String sanitizeUsername(String name) {
        String n = name == null ? "" : name.trim();
        if (n.isEmpty()) n = "Player";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n.length(); i++) {
            char c = n.charAt(i);
            if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_') sb.append(c);
        }
        if (sb.length() == 0) sb.append("Player");
        if (sb.length() > 16) sb.setLength(16);
        return sb.toString();
    }

    private static String offlineUuid(String name) {
        return UUID.nameUUIDFromBytes(("OfflinePlayer:" + name).getBytes(StandardCharsets.UTF_8)).toString();
    }

    private static int recommendedRam(Context app) {
        try {
            ActivityManager am = (ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(info);
            long totalMb = info.totalMem / (1024L * 1024L);
            if (totalMb <= 0) return 1024;
            return (int) Math.max(768, Math.min(2048, totalMb / 4));
        } catch (Exception err) {
            return 1024;
        }
    }

    // ---- downloads ----

    static void fetch(String url, File out, String sha1, long size) throws IOException {
        fetch(url, out, sha1, size, null);
    }

    static void fetch(String url, File out, String sha1, long size, FastDownload.Progress progress) throws IOException {
        if (verify(out, sha1, size)) {
            if (progress != null) progress.onProgress(size, size, true);
            return;
        }
        File parent = out.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs()) {
            throw new IOException("cannot create " + parent);
        }
        boolean parallel = size > 1_000_000L;
        try {
            if (parallel) {
                // Large files (client jar, big libraries) use Capri's resumable
                // multi-connection range downloader to avoid a single slow stream.
                String tag = "mc|" + (sha1 == null ? "" : sha1) + "|" + url;
                if (!FastDownload.download(url, out, tag, size, progress)) {
                    throw new IOException("HTTP download failed for " + url);
                }
            } else {
                fetchSmall(url, out, size, progress);
            }
            if (size > 0 && out.length() != size) {
                throw new IOException("size mismatch for " + out.getName() + " (" + out.length() + " != " + size + ")");
            }
            if (sha1 != null && !sha1.isEmpty()) {
                String got;
                try {
                    got = sha1(out);
                } catch (Exception err) {
                    throw new IOException("checksum failed for " + out.getName(), err);
                }
                if (!sha1.equalsIgnoreCase(got)) {
                    throw new IOException("checksum mismatch for " + out.getName());
                }
            }
        } catch (IOException err) {
            FastDownload.reset(out);
            new File(out.getPath() + ".part").delete();
            throw err;
        }
    }

    private static void fetchSmall(String url, File out, long size, FastDownload.Progress progress) throws IOException {
        File part = new File(out.getPath() + ".part");
        IOException last = null;
        for (int attempt = 0; attempt < 4; attempt++) {
            HttpURLConnection c = null;
            try {
                long have = part.exists() ? part.length() : 0;
                if (size > 0 && have > size) {
                    part.delete();
                    have = 0;
                }
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                c.setInstanceFollowRedirects(true);
                c.setRequestProperty("User-Agent", USER_AGENT);
                c.setRequestProperty("Accept-Encoding", "identity");
                if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
                int code = c.getResponseCode();
                boolean resumed = code == 206 && have > 0;
                if (code != 200 && !resumed) {
                    throw new IOException("HTTP " + code + " for " + url);
                }
                if (!resumed) have = 0;
                long declared = c.getContentLengthLong();
                long target = size > 0 ? size : (declared > 0 ? have + declared : 0);
                long total = have;
                long lastNotify = 0;
                try (InputStream in = new BufferedInputStream(c.getInputStream(), 131_072);
                     OutputStream os = new FileOutputStream(part, resumed)) {
                    byte[] buf = new byte[131_072];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        os.write(buf, 0, n);
                        total += n;
                        if (progress != null && System.currentTimeMillis() - lastNotify > 200) {
                            lastNotify = System.currentTimeMillis();
                            progress.onProgress(total, target > 0 ? target : total, target > 0);
                        }
                    }
                    os.flush();
                }
                if (declared > 0 && total != have + declared) {
                    throw new IOException("truncated download for " + out.getName());
                }
                if (size > 0 && total != size) {
                    throw new IOException("size mismatch for " + out.getName() + " (" + total + " != " + size + ")");
                }
                if (progress != null) progress.onProgress(total, target > 0 ? target : total, target > 0);
                if (out.exists()) out.delete();
                if (!part.renameTo(out)) {
                    try (InputStream in = new FileInputStream(part); OutputStream os = new FileOutputStream(out)) {
                        copy(in, os);
                    }
                    part.delete();
                }
                return;
            } catch (IOException err) {
                last = err;
                try { Thread.sleep(600L * (attempt + 1)); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); }
            } finally {
                if (c != null) c.disconnect();
            }
        }
        throw last != null ? last : new IOException("download failed: " + url);
    }

    static boolean verify(File f, String sha1, long size) {
        if (f == null || !f.isFile()) return false;
        if (size > 0 && f.length() != size) return false;
        if (sha1 == null || sha1.isEmpty()) return true;
        try {
            return sha1.equalsIgnoreCase(sha1(f));
        } catch (Exception err) {
            return false;
        }
    }

    static String sha1(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-1");
        try (InputStream in = new BufferedInputStream(new FileInputStream(f))) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        }
        byte[] d = md.digest();
        StringBuilder sb = new StringBuilder(d.length * 2);
        for (byte b : d) sb.append(String.format("%02x", b & 0xff));
        return sb.toString();
    }

    // ---- mod loaders (Fabric, Quilt, legacy Forge) ----

    // Adds the loader's libraries to the classpath and returns its entry point.
    // Vanilla instances return null so their behaviour is completely unchanged.
    private static String applyModLoader(Context app, String id, String loader,
                                         StringBuilder cp, List<String> jvm, List<String> game) throws Exception {
        String l = loader == null ? "" : loader.trim().toLowerCase(Locale.ROOT);
        if (l.isEmpty() || "vanilla".equals(l) || "all".equals(l)) return null;
        File loaderDir = new File(root(app), "loaders");
        if (!loaderDir.exists()) loaderDir.mkdirs();
        if ("fabric".equals(l) || "quilt".equals(l)) {
            boolean fabric = "fabric".equals(l);
            String versionsUrl = fabric
                    ? "https://meta.fabricmc.net/v2/versions/loader/" + URLEncoder.encode(id, "UTF-8")
                    : "https://meta.quiltmc.org/v3/versions/loader/" + URLEncoder.encode(id, "UTF-8");
            JSONArray entries = new JSONArray(fetchText(versionsUrl));
            JSONObject chosen = pickStableLoader(entries);
            if (chosen == null) {
                throw new IOException((fabric ? "Fabric" : "Quilt") + " has no loader for Minecraft " + id);
            }
            String loaderVer = chosen.optJSONObject("loader") == null ? "" : chosen.optJSONObject("loader").optString("version", "");
            String profileUrl = fabric
                    ? "https://meta.fabricmc.net/v2/versions/loader/" + URLEncoder.encode(id, "UTF-8") + "/" + URLEncoder.encode(loaderVer, "UTF-8") + "/profile/json"
                    : "https://meta.quiltmc.org/v3/versions/loader/" + URLEncoder.encode(id, "UTF-8") + "/" + URLEncoder.encode(loaderVer, "UTF-8") + "/profile/json";
            JSONObject profile = new JSONObject(fetchText(profileUrl));
            File profileFile = new File(loaderDir, l + "-" + safeInstanceName(id) + ".json");
            writeText(profileFile, profile.toString());
            JSONArray libs = profile.optJSONArray("libraries");
            if (libs != null) {
                for (int i = 0; i < libs.length(); i++) {
                    JSONObject lib = libs.optJSONObject(i);
                    if (lib == null || !rulesAllow(lib.optJSONArray("rules"))) continue;
                    JSONObject dl = lib.optJSONObject("downloads");
                    JSONObject art = dl == null ? null : dl.optJSONObject("artifact");
                    if (art == null || art.optString("url", "").isEmpty()) continue;
                    String path = art.optString("path", mavenPath(lib.optString("name", "")));
                    if (path == null || path.isEmpty()) continue;
                    File jar = new File(librariesDir(app), path);
                    fetch(art.getString("url"), jar, art.optString("sha1", ""), art.optLong("size", 0));
                    if (jar.isFile()) cp.append(jar.getAbsolutePath()).append(File.pathSeparator);
                }
            }
            JSONObject args = profile.optJSONObject("arguments");
            JSONArray jarr = args == null ? null : args.optJSONArray("jvm");
            if (jarr != null) {
                for (int i = 0; i < jarr.length(); i++) {
                    String a = jarr.optString(i, "");
                    // Android's OpenJDK does not accept every desktop HotSpot -XX flag.
                    if (a.startsWith("-XX:")) continue;
                    if (a.startsWith("-DFabricMcEmu=")) a = "-DFabricMcEmu=net.minecraft.client.main.Main";
                    if (!a.isEmpty() && !jvm.contains(a)) jvm.add(a);
                }
            }
            JSONArray garr = args == null ? null : args.optJSONArray("game");
            if (garr != null) game.addAll(expandArgs(garr, new java.util.HashMap<>(), false));
            String mc = profile.optString("mainClass", "");
            if (!mc.isEmpty()) return mc;
            JSONObject lm = chosen.optJSONObject("launcherMeta");
            JSONObject mcs = lm == null ? null : lm.optJSONObject("mainClass");
            return mcs == null ? "" : mcs.optString("client", "");
        }
        if ("forge".equals(l)) {
            String[] parts = id.split("\\.");
            int minor = parts.length > 1 ? Integer.parseInt(parts[1].replaceAll("[^0-9]", "")) : 99;
            if (minor >= 13) {
                throw new IOException("Forge for Minecraft " + id + " needs the desktop Forge installer; on Android use Fabric or Quilt for this version, or Forge on 1.7.10-1.12.2.");
            }
            String promos = fetchText("https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json");
            JSONObject map = new JSONObject(promos).optJSONObject("promos");
            String build = map == null ? "" : map.optString(id + "-recommended", map.optString(id + "-latest", ""));
            if (build.isEmpty()) throw new IOException("No Forge build found for Minecraft " + id);
            String artifact = id + "-" + build + "-" + id;
            File forgeJar = new File(loaderDir, "forge-" + artifact + "-universal.jar");
            fetch("https://maven.minecraftforge.net/net/minecraftforge/forge/" + artifact
                    + "/forge-" + artifact + "-universal.jar", forgeJar, "", 0);
            cp.append(forgeJar.getAbsolutePath()).append(File.pathSeparator);
            File launchwrapper = new File(loaderDir, "launchwrapper-1.12.jar");
            fetch("https://libraries.minecraft.net/net/minecraft/launchwrapper/1.12/launchwrapper-1.12.jar",
                    launchwrapper, "", 0);
            cp.append(launchwrapper.getAbsolutePath()).append(File.pathSeparator);
            if (!game.contains("--tweakClass")) {
                game.add("--tweakClass");
                game.add("cpw.mods.fml.common.launcher.FMLTweaker");
            }
            if (!game.contains("--versionType")) {
                game.add("--versionType");
                game.add("Forge");
            }
            return "net.minecraft.launchwrapper.Launch";
        }
        if ("neoforge".equals(l)) {
            throw new IOException("Mod loader '" + l + "' is not available on CapriCraft Android yet. Choose Fabric or Quilt (or Forge on 1.7.10-1.12.2).");
        }
        throw new IOException("Unknown mod loader: " + loader);
    }

    private static JSONObject pickStableLoader(JSONArray entries) throws Exception {
        JSONObject first = null;
        for (int i = 0; i < entries.length(); i++) {
            JSONObject e = entries.optJSONObject(i);
            if (e == null) continue;
            if (first == null) first = e;
            JSONObject lv = e.optJSONObject("loader");
            boolean stable = e.optBoolean("stable", false) || (lv != null && lv.optBoolean("stable", false));
            if (stable) return e;
        }
        return first;
    }

    private static String fetchText(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", USER_AGENT);
        c.setRequestProperty("Accept-Encoding", "identity");
        try {
            int code = c.getResponseCode();
            if (code != 200) throw new IOException("HTTP " + code + " for " + url);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            try (InputStream in = new BufferedInputStream(c.getInputStream(), 65536)) {
                copy(in, bos);
            }
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            c.disconnect();
        }
    }

    private static void seedMojoDefaults(Context app) {
        try {
            File gameRoot = root(app);
            if (!gameRoot.exists()) gameRoot.mkdirs();
            File opts = new File(gameRoot, "options.txt");
            if (!opts.isFile()) {
                copyAssetToFile(app, "mojo/options.txt", opts);
            }
            File workResolv = new File(CapriEngine.workDir(app), "resolv.conf");
            if (!workResolv.isFile()) {
                copyAssetToFile(app, "mojo/resolv.conf", workResolv);
            }
            File rootResolv = new File(gameRoot, "resolv.conf");
            if (!rootResolv.isFile()) {
                copyAssetToFile(app, "mojo/resolv.conf", rootResolv);
            }
        } catch (Exception err) {
            Log.w(TAG, "seedMojoDefaults failed: " + err.getMessage());
        }
    }

    private static void copyAssetToFile(Context app, String assetPath, File out) throws IOException {
        File parent = out.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        try (InputStream in = app.getAssets().open(assetPath);
             OutputStream os = new FileOutputStream(out)) {
            copy(in, os);
        }
    }

    static String readText(File file) throws IOException {
        try (InputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            copy(in, out);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    static void writeText(File file, String text) throws IOException {
        File parent = file.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }

    static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    }
}
