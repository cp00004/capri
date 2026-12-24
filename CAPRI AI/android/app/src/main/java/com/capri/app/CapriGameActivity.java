package com.capri.app;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.widget.Button;
import android.widget.GridLayout;

import org.json.JSONObject;

import java.io.File;

// Capri's own Minecraft game surface.
// The actual game runs inside Capri's bundled OpenJDK JVM (libcaprijvm.so) on a
// background thread. This activity owns the Android surface and forwards basic
// input into the running game's LWJGL bridge.
public class CapriGameActivity extends Activity implements SurfaceHolder.Callback {
    private static final String TAG = "CapriGame";

    private SurfaceView surfaceView;
    private TextView statusView;
    private ProgressBar progressView;
    private FrameLayout loadingOverlay;
    private FrameLayout controlsOverlay;
    private Button hudToggleBtn;
    private boolean hudVisible = true;
    private boolean sprintOn = false;
    private boolean sneakOn = false;
    private volatile boolean surfaceReady = false;
    private volatile boolean launchStarted = false;
    private final Handler ui = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        Thread.setDefaultUncaughtExceptionHandler((thread, throwable) -> {
            Log.e(TAG, "Uncaught exception in " + thread.getName(), throwable);
            try {
                CapriCraft.gameFinished(getApplicationContext(), -1, "Crash: " + (throwable.getMessage() == null ? String.valueOf(throwable) : throwable.getMessage()));
            } catch (Throwable ignored) {}
            finish();
        });
        super.onCreate(savedInstanceState);
        CapriCraft.attach(getApplicationContext());

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        surfaceView = new SurfaceView(this);
        surfaceView.getHolder().addCallback(this);
        surfaceView.setOnTouchListener((v, ev) -> handleSurfaceTouch(ev));
        root.addView(surfaceView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        buildControlsOverlay(root);

        loadingOverlay = new FrameLayout(this);
        loadingOverlay.setBackgroundColor(0xCC101722);
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(32, 28, 32, 28);
        panel.setBackgroundColor(0xF01A2637);

        statusView = new TextView(this);
        statusView.setTextColor(Color.WHITE);
        statusView.setTextSize(16f);
        statusView.setText("Preparing Minecraft...");
        panel.addView(statusView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        progressView = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressView.setMax(100);
        progressView.setIndeterminate(true);
        LinearLayout.LayoutParams progressParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        progressParams.topMargin = 20;
        panel.addView(progressView, progressParams);
        loadingOverlay.addView(panel, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        root.addView(loadingOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        CapriJvm.setGameActivity(this);
        setContentView(root);
        hideSystemUi();
    }

    private void hideSystemUi() {
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    public void surfaceCreated(SurfaceHolder holder) {
        // Actual init happens in surfaceChanged where we have real size.
    }

    @Override
    public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {
        if (!surfaceReady) {
            int rc = CapriJvm.surfaceCreated(holder.getSurface(), width, height);
            Log.i(TAG, "surfaceCreated rc=" + rc + " size=" + width + "x" + height);
            if (rc != 0) {
                postStatus("Surface init failed (" + rc + ").");
                return;
            }
            surfaceReady = true;
            CapriJvm.inputResize(width, height);
            maybeLaunch();
        } else {
            CapriJvm.surfaceChanged(width, height);
            CapriJvm.inputResize(width, height);
        }
    }

    @Override
    public void surfaceDestroyed(SurfaceHolder holder) {
        surfaceReady = false;
        CapriJvm.surfaceDestroyed();
    }

    private void maybeLaunch() {
        if (launchStarted || !surfaceReady) return;
        launchStarted = true;
        Log.i(TAG, "maybeLaunch: surfaceReady=" + surfaceReady + " size=" + surfaceView.getWidth() + "x" + surfaceView.getHeight());
        final String version = strExtra("version", CapriCraft.DEFAULT_VERSION);
        final String username = strExtra("username", "Player");
        final String server = strExtra("server", "");
        postStatus("Preparing Minecraft " + version + "...");
        Thread t = new Thread(() -> runGame(version, username, server), "capri-mc-main");
        t.setDaemon(false);
        t.start();
    }

    private void runGame(String version, String username, String server) {
        try {
            postStatus("Checking runtime...");
            CapriCraft.report(null, "starting", 1, "Preparing Minecraft " + version + "...");
            // Ensure engine bridge/patch jars exist on disk for the JVM classpath.
            CapriEngine.ensureEngineJars(getApplicationContext());

            if (!CapriCraft.isInstalled(getApplicationContext(), version)) {
                postStatus("Installing Minecraft " + version + "...");
                CapriCraft.install(getApplicationContext(), version, true);
            }

            postStatus("Building launch...");
            CapriCraft.report(null, "launch", 94, "Building launch for Minecraft " + version);
            JSONObject spec = CapriCraft.launchSpec(getApplicationContext(), version, username, server);
            int javaMajor = spec.optInt("javaMajorVersion", 21);
            CapriEngine.ensureRuntime(getApplicationContext(), javaMajor, (stage, done, total, known) -> {
                if (stage != null && stage.startsWith("download")) {
                    String text = total > 0
                            ? "Downloading Java " + javaMajor + " runtime  " + (done / (1024 * 1024)) + " / " + (total / (1024 * 1024)) + " MB"
                            : "Downloading Java " + javaMajor + " runtime...";
                    int pct = known && total > 0 ? 94 + (int) Math.min(4, done * 4 / total) : 94;
                    CapriCraft.report(null, "runtime", pct, text);
                    postProgress(text, done, total, known);
                } else {
                    CapriCraft.report(null, "runtime", 98, "Installing Java " + javaMajor + " runtime...");
                    postProgress("Installing Java " + javaMajor + " runtime...", 0, 0, false);
                }
            });
            File tmp = new File(new File(getFilesDir(), "engine/minecraft"), "tmp");
            if (!tmp.exists()) tmp.mkdirs();
            String mainClass = spec.optString("mainClass", "net.minecraft.client.main.Main");

            java.util.ArrayList<String> jvm = new java.util.ArrayList<>();
            org.json.JSONArray jvmArr = spec.optJSONArray("jvm");
            if (jvmArr != null) {
                boolean skipClasspathValue = false;
                for (int i = 0; i < jvmArr.length(); i++) {
                    String arg = jvmArr.optString(i);
                    if (skipClasspathValue) { skipClasspathValue = false; continue; }
                    if ("-cp".equals(arg) || "-classpath".equals(arg)) { skipClasspathValue = true; continue; }
                    if (arg.startsWith("-Djava.class.path=")) continue;
                    jvm.add(arg);
                }
            }

            // Classpath is passed as -Djava.class.path by native launcher; keep -cp too.
            // Ensure java.library.path points at app native libs (contains libcaprijvm/liblwjgl/libglshim).
            String nativeDir = getApplicationInfo().nativeLibraryDir;
            // Make sure both the app native libs (libcaprijvm/liblwjgl/libglshim)
            // and the version-specific natives dir are searchable.
            boolean hasLibPath = false;
            boolean isLwjgl3 = spec.optBoolean("isLwjgl3", false);
            for (int i = 0; i < jvm.size(); i++) {
                String a = jvm.get(i);
                if (a.startsWith("-Djava.library.path=")) {
                    String v = a.substring("-Djava.library.path=".length());
                    if (!isLwjgl3 && !v.contains(nativeDir)) {
                        jvm.set(i, "-Djava.library.path=" + nativeDir + File.pathSeparator + v);
                    } else if (isLwjgl3 && (v.isEmpty() || !new File(v).isDirectory())) {
                        jvm.set(i, "-Djava.library.path=" + nativeDir);
                    }
                    hasLibPath = true;
                    break;
                }
            }
            if (!hasLibPath) jvm.add(0, "-Djava.library.path=" + nativeDir);
            if (!spec.optBoolean("isLwjgl3", false)) {
                boolean hasLwjglPath = false;
                for (int i = 0; i < jvm.size(); i++) {
                    String a = jvm.get(i);
                    if (a.startsWith("-Dorg.lwjgl.librarypath=")) {
                        String v = a.substring("-Dorg.lwjgl.librarypath=".length());
                        if (!v.contains(nativeDir)) jvm.set(i, "-Dorg.lwjgl.librarypath=" + nativeDir + File.pathSeparator + v);
                        hasLwjglPath = true;
                        break;
                    }
                }
                if (!hasLwjglPath) jvm.add("-Dorg.lwjgl.librarypath=" + nativeDir);
            } else {
                // LWJGL3: ensure app native libs (libopenal/libglfw/libgl4es/libfreetype)
                // are on the LWJGL library path alongside extracted natives.
                boolean hasLwjglPath = false;
                for (int i = 0; i < jvm.size(); i++) {
                    String a = jvm.get(i);
                    if (a.startsWith("-Dorg.lwjgl.librarypath=")) {
                        String v = a.substring("-Dorg.lwjgl.librarypath=".length());
                        if (!v.contains(nativeDir)) jvm.set(i, "-Dorg.lwjgl.librarypath=" + nativeDir + File.pathSeparator + v);
                        hasLwjglPath = true;
                        break;
                    }
                }
                if (!hasLwjglPath) jvm.add("-Dorg.lwjgl.librarypath=" + nativeDir);
            }

            // Pass one compact classpath value to JNI. Mojang's metadata can
            // include both -cp and -Djava.class.path, which used to duplicate
            // the entire library list and could make JNI startup fail with -5.
            File engineJar = new File(CapriEngine.engineDir(getApplicationContext()), "capri-probe.jar");
            String cp = spec.optString("classpath", "");
            if (engineJar.isFile() && !cp.contains(engineJar.getAbsolutePath())) cp = engineJar.getAbsolutePath() + File.pathSeparator + cp;
            File patchJar = new File(CapriEngine.engineDir(getApplicationContext()), "capri-lwjgl-android.jar");
            if (!spec.optBoolean("isLwjgl3", false) && patchJar.isFile() && !cp.contains(patchJar.getAbsolutePath())) cp = patchJar.getAbsolutePath() + File.pathSeparator + cp;
            jvm.add("-Djava.class.path=" + cp);

            java.util.ArrayList<String> gameArgs = new java.util.ArrayList<>();
            org.json.JSONArray gArr = spec.optJSONArray("game");
            if (gArr != null) for (int i = 0; i < gArr.length(); i++) gameArgs.add(gArr.optString(i));

            // Provide width/height if version expects it through window size args.
            // (Minecraft 1.8.9 reads display size from LWJGL; our AndroidDisplay uses windowWidth/windowHeight.)

            postStatus("Launching Minecraft...");
            CapriCraft.report(null, "launch", 99, "Minecraft is starting");

            File runtimeDir = CapriEngine.runtimeDir(getApplicationContext(), javaMajor);
            File workDir = new File(CapriEngine.engineDir(getApplicationContext()), "work");
            if (!workDir.exists()) workDir.mkdirs();

            String[] jvmArgsArr = jvm.toArray(new String[0]);
            String[] gameArgsArr = gameArgs.toArray(new String[0]);
            // Comprehensive pre-launch diagnostics.
            Log.i(TAG, "=== MINECRAFT LAUNCH DIAGNOSTICS ===");
            Log.i(TAG, "version=" + version + " mainClass=" + mainClass);
            Log.i(TAG, "javaMajor=" + javaMajor + " clientJarValid=" + spec.optBoolean("clientJarValid", false));
            try {
                File vdir = CapriCraft.versionDir(getApplicationContext(), version);
                File cj = new File(vdir, version + ".jar");
                Log.i(TAG, "clientJar=" + cj.getAbsolutePath() + " exists=" + cj.isFile() + " size=" + (cj.isFile() ? cj.length() : -1));
                if (cj.isFile()) {
                    try (java.util.zip.ZipFile zf = new java.util.zip.ZipFile(cj)) {
                        java.util.zip.ZipEntry me = zf.getEntry("net/minecraft/client/main/Main.class");
                        Log.i(TAG, "Main.class present=" + (me != null));
                    }
                }
            } catch (Exception ignored) {}
            String cpStr = spec.optString("classpath", "");
            Log.i(TAG, "classpathLen=" + cpStr.length() + " containsClientJar=" + cpStr.contains(new File(CapriCraft.versionDir(getApplicationContext(), version), version + ".jar").getAbsolutePath()));
            Log.i(TAG, "jvmArgs=" + java.util.Arrays.toString(jvmArgsArr));
            Log.i(TAG, "gameArgs=" + java.util.Arrays.toString(gameArgsArr));
            Log.i(TAG, "runtimeDir=" + CapriEngine.runtimeDir(getApplicationContext(), javaMajor).getAbsolutePath());
            Log.i(TAG, "=== END DIAGNOSTICS ===");
            int rc = CapriJvm.launch(runtimeDir.getAbsolutePath(), workDir.getAbsolutePath(), mainClass, jvmArgsArr, gameArgsArr);
            Log.i(TAG, "JVM exited rc=" + rc);
            File jvmLog = new File(workDir, "jvm.log");
            if (rc != 0) {
                String tail = readLogTail(jvmLog, 12);
                String detail = rc == -7
                        ? "Restart Capri before switching Minecraft versions."
                        : rc == -1
                            ? "JVM did not start (rc=-1). Check jvm.log: " + jvmLog.getAbsolutePath()
                                + (tail.isEmpty() ? "" : "\n" + tail)
                            : (tail.isEmpty() ? "JVM log: " + jvmLog.getAbsolutePath() : tail);
                CapriCraft.gameFinished(getApplicationContext(), rc, detail);
                postStatus(rc == -7
                        ? "Restart Capri before switching Minecraft versions."
                        : "Minecraft exited (" + rc + "):\n" + detail);
            } else {
                CapriCraft.gameFinished(getApplicationContext(), 0, "");
                postStatus("Minecraft closed.");
            }
        } catch (Throwable err) {
            Log.e(TAG, "launch failed", err);
            String msg = err.getMessage() == null ? String.valueOf(err) : err.getMessage();
            CapriCraft.gameFinished(getApplicationContext(), -1, msg);
            postStatus("Launch failed: " + msg);
        }
    }

    private static String readLogTail(File f, int maxLines) {
        if (f == null || !f.isFile()) return "";
        try {
            byte[] data = java.nio.file.Files.readAllBytes(f.toPath());
            String text = new String(data, java.nio.charset.StandardCharsets.UTF_8).trim();
            if (text.isEmpty()) return "";
            String[] lines = text.split("\\r?\\n");
            int start = Math.max(0, lines.length - maxLines);
            StringBuilder sb = new StringBuilder();
            for (int i = start; i < lines.length; i++) {
                if (sb.length() > 0) sb.append('\n');
                sb.append(lines[i]);
            }
            return sb.toString();
        } catch (Throwable ignored) {
            return "";
        }
    }

    private void postStatus(final String msg) {
        Log.i(TAG, msg);
        ui.post(() -> {
            boolean failed = msg.startsWith("Launch failed:") || msg.startsWith("Minecraft exited (");
            loadingOverlay.setVisibility(View.VISIBLE);
            statusView.setVisibility(View.VISIBLE);
            statusView.setText(msg);
            progressView.setVisibility(failed ? View.GONE : View.VISIBLE);
            if (!failed) progressView.setIndeterminate(true);
        });
    }

    private void postProgress(final String msg, final long done, final long total, final boolean known) {
        Log.i(TAG, msg);
        ui.post(() -> {
            loadingOverlay.setVisibility(View.VISIBLE);
            statusView.setVisibility(View.VISIBLE);
            statusView.setText(msg);
            progressView.setVisibility(View.VISIBLE);
            if (known && total > 0) {
                progressView.setIndeterminate(false);
                progressView.setProgress((int) Math.min(100, Math.max(0, done * 100 / total)));
            } else {
                progressView.setIndeterminate(true);
            }
        });
    }

    // Native EGL calls this after Minecraft successfully presents its first
    // frame. Keep the progress screen visible until that point so JVM startup
    // cannot look like a frozen black screen.
    void onMinecraftFirstFrame() {
        CapriCraft.report(null, "launched", 100, "Minecraft is running");
        ui.post(() -> {
            if (loadingOverlay != null && !isFinishing()) loadingOverlay.setVisibility(View.GONE);
            if (controlsOverlay != null && !isFinishing()) controlsOverlay.setVisibility(View.VISIBLE);
            if (hudToggleBtn != null && !isFinishing()) hudToggleBtn.setVisibility(View.VISIBLE);
        });
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private Button makeControlButton(String label, int bgColor) {
        Button b = new Button(this);
        b.setText(label);
        b.setTextColor(Color.WHITE);
        b.setTextSize(11f);
        b.setAllCaps(false);
        b.setPadding(dp(4), dp(2), dp(4), dp(2));
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(bgColor);
        gd.setCornerRadius(dp(10));
        gd.setStroke(dp(1), 0x55FFFFFF);
        b.setBackground(gd);
        return b;
    }

    private void bindKeyButton(Button b, final int lwjglKey) {
        b.setOnTouchListener((v, ev) -> {
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    v.setAlpha(0.65f);
                    CapriJvm.inputKey(lwjglKey, true);
                    return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    v.setAlpha(1f);
                    CapriJvm.inputKey(lwjglKey, false);
                    return true;
                default:
                    return false;
            }
        });
    }

    private void bindMouseButton(Button b, final int mouseBtn) {
        b.setOnTouchListener((v, ev) -> {
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    v.setAlpha(0.65f);
                    CapriJvm.inputMouseButton(mouseBtn, true);
                    return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    v.setAlpha(1f);
                    CapriJvm.inputMouseButton(mouseBtn, false);
                    return true;
                default:
                    return false;
            }
        });
    }

    private void buildControlsOverlay(FrameLayout root) {
        controlsOverlay = new FrameLayout(this);
        controlsOverlay.setVisibility(View.GONE);

        // Top utility bar (ESC, CHAT, TAB, F5)
        LinearLayout topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        int[][] topKeys = new int[][] { {1}, {20}, {15}, {63} };
        String[] topLabels = new String[] { "ESC", "CHAT", "TAB", "F5" };
        for (int i = 0; i < topLabels.length; i++) {
            Button b = makeControlButton(topLabels[i], 0x88121722);
            bindKeyButton(b, topKeys[i][0]);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(48), dp(34));
            lp.rightMargin = dp(6);
            topBar.addView(b, lp);
        }
        FrameLayout.LayoutParams topLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
        topLp.setMargins(dp(12), dp(10), 0, 0);
        controlsOverlay.addView(topBar, topLp);

        // Left Movement D-Pad (W/A/S/D + Sprint + Sneak)
        GridLayout dpad = new GridLayout(this);
        dpad.setColumnCount(3);
        dpad.setRowCount(4);
        int btnSize = dp(48);
        int gap = dp(4);

        Button up = makeControlButton("▲", 0x88182232); bindKeyButton(up, 17);
        Button left = makeControlButton("◀", 0x88182232); bindKeyButton(left, 30);
        Button mid = makeControlButton("RUN", 0x88182232);
        mid.setOnClickListener(v -> {
            sprintOn = !sprintOn;
            CapriJvm.inputKey(29, sprintOn);
            v.setAlpha(sprintOn ? 1f : 0.7f);
            ((GradientDrawable) v.getBackground()).setColor(sprintOn ? 0xCC10B981 : 0x88182232);
        });
        Button right = makeControlButton("▶", 0x88182232); bindKeyButton(right, 32);
        Button down = makeControlButton("▼", 0x88182232); bindKeyButton(down, 31);
        Button sneak = makeControlButton("SNEAK", 0x88182232);
        sneak.setOnClickListener(v -> {
            sneakOn = !sneakOn;
            CapriJvm.inputKey(42, sneakOn);
            ((GradientDrawable) v.getBackground()).setColor(sneakOn ? 0xCC0EA5E9 : 0x88182232);
        });

        dpad.addView(up, gridLp(1, 0, 1, btnSize, btnSize, gap));
        dpad.addView(left, gridLp(0, 1, 1, btnSize, btnSize, gap));
        dpad.addView(mid, gridLp(1, 1, 1, btnSize, btnSize, gap));
        dpad.addView(right, gridLp(2, 1, 1, btnSize, btnSize, gap));
        dpad.addView(down, gridLp(1, 2, 1, btnSize, btnSize, gap));
        dpad.addView(sneak, gridLp(0, 3, 3, btnSize * 3 + gap * 2, dp(36), gap));

        FrameLayout.LayoutParams dpadLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.START);
        dpadLp.setMargins(dp(16), 0, 0, dp(64));
        controlsOverlay.addView(dpad, dpadLp);

        // Right Action Pad (ATK, USE, JMP, INV, DROP)
        GridLayout actions = new GridLayout(this);
        actions.setColumnCount(2);
        actions.setRowCount(3);
        int actW = dp(58);
        int actH = dp(46);

        Button atk = makeControlButton("ATK", 0x99DC2626); bindMouseButton(atk, 0);
        Button use = makeControlButton("USE", 0x990284C7); bindMouseButton(use, 1);
        Button inv = makeControlButton("INV", 0x88182232); bindKeyButton(inv, 18);
        Button drop = makeControlButton("DROP", 0x88182232); bindKeyButton(drop, 16);
        Button jmp = makeControlButton("JUMP", 0x9910B981); bindKeyButton(jmp, 57);

        actions.addView(atk, gridLp(0, 0, 1, actW, actH, gap));
        actions.addView(use, gridLp(1, 0, 1, actW, actH, gap));
        actions.addView(inv, gridLp(0, 1, 1, actW, dp(38), gap));
        actions.addView(drop, gridLp(1, 1, 1, actW, dp(38), gap));
        actions.addView(jmp, gridLp(0, 2, 2, actW * 2 + gap, dp(44), gap));

        FrameLayout.LayoutParams actLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.END);
        actLp.setMargins(0, 0, dp(16), dp(64));
        controlsOverlay.addView(actions, actLp);

        // Bottom 9-slot Hotbar
        LinearLayout hotbar = new LinearLayout(this);
        hotbar.setOrientation(LinearLayout.HORIZONTAL);
        hotbar.setGravity(Gravity.CENTER);
        for (int s = 1; s <= 9; s++) {
            final int keyCode = s + 1; // LWJGL KEY_1=2 .. KEY_9=10
            Button slot = makeControlButton(String.valueOf(s), 0x88101622);
            bindKeyButton(slot, keyCode);
            LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(dp(34), dp(34));
            slp.setMargins(dp(2), 0, dp(2), 0);
            hotbar.addView(slot, slp);
        }
        FrameLayout.LayoutParams hotLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        hotLp.setMargins(0, 0, 0, dp(12));
        controlsOverlay.addView(hotbar, hotLp);

        root.addView(controlsOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        // Always-visible HUD toggle in top-right
        hudToggleBtn = makeControlButton("HUD", 0x99121722);
        hudToggleBtn.setVisibility(View.GONE);
        hudToggleBtn.setOnClickListener(v -> {
            hudVisible = !hudVisible;
            controlsOverlay.setVisibility(hudVisible ? View.VISIBLE : View.GONE);
        });
        FrameLayout.LayoutParams hudLp = new FrameLayout.LayoutParams(dp(52), dp(34), Gravity.TOP | Gravity.END);
        hudLp.setMargins(0, dp(10), dp(12), 0);
        root.addView(hudToggleBtn, hudLp);
    }

    private GridLayout.LayoutParams gridLp(int col, int row, int colSpan, int w, int h, int gap) {
        GridLayout.LayoutParams lp = new GridLayout.LayoutParams(
                GridLayout.spec(row), GridLayout.spec(col, colSpan));
        lp.width = w;
        lp.height = h;
        lp.setMargins(gap / 2, gap / 2, gap / 2, gap / 2);
        return lp;
    }

    private String strExtra(String key, String def) {
        String v = getIntent() == null ? null : getIntent().getStringExtra(key);
        return (v == null || v.trim().isEmpty()) ? def : v.trim();
    }

    private boolean handleSurfaceTouch(MotionEvent ev) {
        int idx = ev.getActionIndex();
        int x = (int) ev.getX(idx);
        int y = (int) ev.getY(idx);
        switch (ev.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
            case MotionEvent.ACTION_POINTER_DOWN:
                CapriJvm.inputMouseMove(x, y);
                CapriJvm.inputMouseButton(0, true);
                break;
            case MotionEvent.ACTION_MOVE:
                CapriJvm.inputMouseMove((int) ev.getX(), (int) ev.getY());
                break;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_POINTER_UP:
            case MotionEvent.ACTION_CANCEL:
                CapriJvm.inputMouseMove(x, y);
                CapriJvm.inputMouseButton(0, false);
                break;
            default:
                break;
        }
        return true;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        // Best-effort: map Android keycodes to LWJGL keycodes where obvious.
        int lw = mapKey(event.getKeyCode());
        if (lw != 0) {
            boolean down = event.getAction() == KeyEvent.ACTION_DOWN;
            CapriJvm.inputKey(lw, down);
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private static int mapKey(int androidCode) {
        // LWJGL Keyboard constants (subset).
        switch (androidCode) {
            case KeyEvent.KEYCODE_ESCAPE: return 1;
            case KeyEvent.KEYCODE_W: return 17;
            case KeyEvent.KEYCODE_A: return 30;
            case KeyEvent.KEYCODE_S: return 31;
            case KeyEvent.KEYCODE_D: return 32;
            case KeyEvent.KEYCODE_SPACE: return 57;
            case KeyEvent.KEYCODE_SHIFT_LEFT:
            case KeyEvent.KEYCODE_SHIFT_RIGHT: return 42;
            case KeyEvent.KEYCODE_E: return 18;
            case KeyEvent.KEYCODE_Q: return 16;
            case KeyEvent.KEYCODE_ENTER: return 28;
            case KeyEvent.KEYCODE_BACK: return 1;
            default: return 0;
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        CapriJvm.surfaceDestroyed();
    }
}
