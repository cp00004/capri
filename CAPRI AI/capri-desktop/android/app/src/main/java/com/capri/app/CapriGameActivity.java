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
import android.widget.Button;
import android.widget.GridLayout;
import android.widget.ImageView;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.channels.FileChannel;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

// Capri's own Minecraft game surface.
// The actual game runs inside Capri's bundled OpenJDK JVM (libcaprijvm.so) on a
// background thread. This activity owns the Android surface and forwards basic
// input into the running game's LWJGL bridge.
public class CapriGameActivity extends Activity implements SurfaceHolder.Callback {
    private static final String TAG = "CapriGame";

    // Launch timeout: if the JVM does not return within this window, treat as failure.
    private static final long LAUNCH_TIMEOUT_MS = 120_000;

    private SurfaceView surfaceView;
    private TextView stageView;
    private TextView statusView;
    private TextView pctView;
    private ProgressBar progressView;
    private ImageView logoView;
    private FrameLayout loadingOverlay;
    private FrameLayout errorOverlay;
    private FrameLayout controlsOverlay;
    private Button hudToggleBtn;
    private Button retryBtn;
    private TextView errorDetailView;
    private boolean hudVisible = true;
    private boolean sprintOn = false;
    private boolean sneakOn = false;
    private volatile boolean surfaceReady = false;
    private volatile boolean launchStarted = false;
    private volatile boolean launchFinished = false;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final AtomicLong launchStartTime = new AtomicLong(0);
    private String currentVersion = "";
    private String currentUsername = "";
    private String currentServer = "";

    // Seven real-time launch stages with accurate progress ranges.
    private enum LaunchStage {
        PREPARING(0, 10, "Preparing Minecraft"),
        CHECKING_FILES(10, 25, "Checking game files"),
        INITIALIZING_JAVA(25, 50, "Initializing Java"),
        LOADING_NATIVES(50, 70, "Loading native libraries"),
        INITIALIZING_GRAPHICS(70, 90, "Initializing graphics"),
        STARTING_MINECRAFT(90, 99, "Starting Minecraft"),
        LOADED(100, 100, "Minecraft loaded");

        final int from;
        final int to;
        final String label;

        LaunchStage(int from, int to, String label) {
            this.from = from;
            this.to = to;
            this.label = label;
        }
    }

    private volatile LaunchStage currentStage = LaunchStage.PREPARING;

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

        // ---- Polished launch overlay ----
        loadingOverlay = new FrameLayout(this);
        loadingOverlay.setBackgroundColor(Color.BLACK);
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setBackgroundColor(0xAA101010);
        panel.setPadding(40, 36, 40, 36);

        // Minecraft logo / branding
        logoView = new ImageView(this);
        logoView.setImageResource(R.drawable.splash);
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(
                dp(120), dp(120));
        logoParams.bottomMargin = dp(20);
        logoView.setLayoutParams(logoParams);
        panel.addView(logoView);

        // Stage title (e.g. "Initializing Java")
        stageView = new TextView(this);
        stageView.setTextColor(0xFF78C850);
        stageView.setTextSize(20f);
        stageView.setTypeface(null, android.graphics.Typeface.BOLD);
        stageView.setText(currentStage.label);
        stageView.setGravity(Gravity.CENTER);
        panel.addView(stageView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        // Detail status (e.g. "Downloading Java 25 runtime...")
        statusView = new TextView(this);
        statusView.setTextColor(Color.WHITE);
        statusView.setTextSize(14f);
        statusView.setText("Preparing to launch...");
        statusView.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams statusParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        statusParams.topMargin = dp(8);
        panel.addView(statusView, statusParams);

        // Percentage label (e.g. "45%")
        pctView = new TextView(this);
        pctView.setTextColor(0xFF78C850);
        pctView.setTextSize(16f);
        pctView.setTypeface(null, android.graphics.Typeface.BOLD);
        pctView.setText("0%");
        pctView.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams pctParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        pctParams.topMargin = dp(4);
        panel.addView(pctView, pctParams);

        // Determinate progress bar
        progressView = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressView.setMax(100);
        progressView.setProgress(0);
        progressView.setIndeterminate(false);
        LinearLayout.LayoutParams progressParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(6));
        progressParams.topMargin = dp(20);
        panel.addView(progressView, progressParams);

        loadingOverlay.addView(panel, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        root.addView(loadingOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        // ---- Error overlay (hidden by default) ----
        errorOverlay = new FrameLayout(this);
        errorOverlay.setBackgroundColor(Color.BLACK);
        errorOverlay.setVisibility(View.GONE);
        LinearLayout errorPanel = new LinearLayout(this);
        errorPanel.setOrientation(LinearLayout.VERTICAL);
        errorPanel.setGravity(Gravity.CENTER);
        errorPanel.setBackgroundColor(0xAA2A1A1A);
        errorPanel.setPadding(40, 36, 40, 36);

        TextView errorTitle = new TextView(this);
        errorTitle.setTextColor(0xFFFF6B6B);
        errorTitle.setTextSize(18f);
        errorTitle.setTypeface(null, android.graphics.Typeface.BOLD);
        errorTitle.setText("Launch failed");
        errorTitle.setGravity(Gravity.CENTER);
        errorPanel.addView(errorTitle, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        errorDetailView = new TextView(this);
        errorDetailView.setTextColor(Color.WHITE);
        errorDetailView.setTextSize(13f);
        errorDetailView.setText("");
        errorDetailView.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams detailParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        detailParams.topMargin = dp(12);
        errorPanel.addView(errorDetailView, detailParams);

        retryBtn = new Button(this);
        retryBtn.setText("RETRY");
        retryBtn.setTextColor(Color.WHITE);
        retryBtn.setTextSize(14f);
        retryBtn.setAllCaps(false);
        retryBtn.setPadding(dp(16), dp(8), dp(16), dp(8));
        retryBtn.setOnClickListener(v -> retryLaunch());
        GradientDrawable retryBg = new GradientDrawable();
        retryBg.setColor(0xFF2A4A2A);
        retryBg.setCornerRadius(dp(8));
        retryBg.setStroke(dp(1), 0x55FFFFFF);
        retryBtn.setBackground(retryBg);
        LinearLayout.LayoutParams retryParams = new LinearLayout.LayoutParams(
                dp(100), dp(40));
        retryParams.topMargin = dp(20);
        retryParams.gravity = Gravity.CENTER;
        errorPanel.addView(retryBtn, retryParams);

        errorOverlay.addView(errorPanel, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        root.addView(errorOverlay, new FrameLayout.LayoutParams(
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
    }

    @Override
    public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {
        if (!surfaceReady) {
            int rc = CapriJvm.surfaceCreated(holder.getSurface(), width, height);
            Log.i(TAG, "surfaceCreated rc=" + rc + " size=" + width + "x" + height);
            if (rc != 0) {
                postStatus("Surface init failed (" + rc + ").", false);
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
        Log.i(TAG, "maybeLaunch: surfaceReady=" + surfaceReady);
        currentVersion = strExtra("version", CapriCraft.DEFAULT_VERSION);
        currentUsername = strExtra("username", "Player");
        currentServer = strExtra("server", "");
        setStage(LaunchStage.PREPARING, "Preparing to launch " + currentVersion + "...", 0, true);
        Thread t = new Thread(() -> runGame(currentVersion, currentUsername, currentServer), "capri-mc-main");
        t.setDaemon(false);
        t.start();
    }

    private void runGame(String version, String username, String server) {
        try {
            // Stage 1: Preparing Minecraft
            setStage(LaunchStage.PREPARING, "Preparing Minecraft " + version + "...", 5, true);
            CapriCraft.report(null, "starting", 5, "Preparing Minecraft " + version + "...");

            // Stage 2: Checking game files
            setStage(LaunchStage.CHECKING_FILES, "Checking game files...", 15, true);
            CapriCraft.report(null, "starting", 15, "Checking game files...");
            CapriEngine.ensureEngineJars(getApplicationContext());

            boolean needsInstall = !CapriCraft.isInstalled(getApplicationContext(), version);
            if (needsInstall) {
                setStage(LaunchStage.CHECKING_FILES, "Installing Minecraft " + version + "...", 20, true);
                CapriCraft.report(null, "install", 20, "Installing Minecraft " + version + "...");
                CapriCraft.install(getApplicationContext(), version, true);
            }
            setStage(LaunchStage.CHECKING_FILES, "Game files ready.", 25, true);
            CapriCraft.report(null, "launch", 25, "Game files ready.");

            // Stage 3: Initializing Java
            setStage(LaunchStage.INITIALIZING_JAVA, "Building launch...", 30, true);
            CapriCraft.report(null, "launch", 30, "Building launch...");
            JSONObject spec = CapriCraft.launchSpec(getApplicationContext(), version, username, server);
            int javaMajor = spec.optInt("javaMajorVersion", 21);

            // Diagnostics: log the resolved Java major and runtime directory.
            File runtimeDirForLog = CapriEngine.runtimeDir(getApplicationContext(), javaMajor);
            Log.i(TAG, "=== LAUNCH SPEC ===");
            Log.i(TAG, "version=" + version + " mainClass=" + spec.optString("mainClass", "?"));
            Log.i(TAG, "javaMajor=" + javaMajor + " runtimeDir=" + runtimeDirForLog.getAbsolutePath());
            Log.i(TAG, "isLwjgl3=" + spec.optBoolean("isLwjgl3", false) + " clientJarValid=" + spec.optBoolean("clientJarValid", false));
            Log.i(TAG, "=== END LAUNCH SPEC ===");

            // Java runtime download/install with real byte progress.
            final AtomicLong lastReportTime = new AtomicLong(0);
            CapriEngine.ensureRuntime(getApplicationContext(), javaMajor, (stage, done, total, known) -> {
                if (stage != null && stage.startsWith("download")) {
                    long now = System.currentTimeMillis();
                    if (now - lastReportTime.get() < 150) return;
                    lastReportTime.set(now);
                    String text = total > 0
                            ? "Downloading Java " + javaMajor + " runtime  " + (done / (1024 * 1024)) + " / " + (total / (1024 * 1024)) + " MB"
                            : "Downloading Java " + javaMajor + " runtime...";
                    int pct = known && total > 0
                            ? 30 + (int) Math.min(20, done * 20 / total)
                            : 35;
                    ui.post(() -> {
                        stageView.setText("Initializing Java");
                        statusView.setText(text);
                        pctView.setText(pct + "%");
                        progressView.setIndeterminate(false);
                        progressView.setProgress(pct);
                    });
                    CapriCraft.report(null, "runtime", pct, text);
                } else {
                    ui.post(() -> {
                        stageView.setText("Initializing Java");
                        statusView.setText("Installing Java " + javaMajor + " runtime...");
                        pctView.setText("50%");
                        progressView.setIndeterminate(true);
                    });
                    CapriCraft.report(null, "runtime", 50, "Installing Java " + javaMajor + " runtime...");
                }
            });
            setStage(LaunchStage.INITIALIZING_JAVA, "Java runtime ready.", 50, true);
            CapriCraft.report(null, "launch", 50, "Java runtime ready.");

            // Verify the selected Java runtime is actually ready before launching.
            File runtimeDirForLaunch = CapriEngine.runtimeDir(getApplicationContext(), javaMajor);
            if (!CapriEngine.isRuntimeReady(getApplicationContext(), javaMajor)) {
                throw new IOException("Java " + javaMajor + " runtime not ready at " + runtimeDirForLaunch.getAbsolutePath());
            }
            Log.i(TAG, "Java " + javaMajor + " runtime verified at " + runtimeDirForLaunch.getAbsolutePath());

            String mainClass = spec.optString("mainClass", "net.minecraft.client.main.Main");

            // Stage 4: Loading native libraries
            setStage(LaunchStage.LOADING_NATIVES, "Loading native libraries...", 55, true);
            CapriCraft.report(null, "launch", 55, "Loading native libraries...");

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

            String nativeDir = getApplicationInfo().nativeLibraryDir;
            boolean hasLibPath = false;
            boolean isLwjgl3 = spec.optBoolean("isLwjgl3", false);
            File lwjglNativesDir = new File(CapriEngine.engineDir(getApplicationContext()), "lwjgl3-natives-" + currentVersion);
            if (isLwjgl3 && !lwjglNativesDir.exists()) lwjglNativesDir.mkdirs();

            // Copy bundled native libs from APK nativeLibraryDir into lwjglNativesDir
            // so LWJGL3 can find libopenal.so, libglfw.so, etc. via org.lwjgl.librarypath.
            if (isLwjgl3) {
                String[] bundled = { "libopenal.so", "libglfw.so", "libgl4es_114.so", "libfreetype.so" };
                for (String name : bundled) {
                    File src = new File(nativeDir, name);
                    File dst = new File(lwjglNativesDir, name);
                    if (src.isFile() && (!dst.isFile() || dst.length() != src.length())) {
                        try (FileChannel in = new FileInputStream(src).getChannel();
                             FileChannel out = new FileOutputStream(dst).getChannel()) {
                            out.transferFrom(in, 0, in.size());
                            dst.setReadable(true, false);
                        } catch (IOException ignored) {}
                    }
                }
            }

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
            if (!isLwjgl3) {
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
                boolean hasLwjglPath = false;
                for (int i = 0; i < jvm.size(); i++) {
                    String a = jvm.get(i);
                    if (a.startsWith("-Dorg.lwjgl.librarypath=")) {
                        String v = a.substring("-Dorg.lwjgl.librarypath=".length());
                        String combined = lwjglNativesDir.getAbsolutePath() + File.pathSeparator + nativeDir;
                        if (!v.equals(combined)) jvm.set(i, "-Dorg.lwjgl.librarypath=" + combined);
                        hasLwjglPath = true;
                        break;
                    }
                }
                if (!hasLwjglPath) jvm.add("-Dorg.lwjgl.librarypath=" + lwjglNativesDir.getAbsolutePath() + File.pathSeparator + nativeDir);
            }

            File engineJar = new File(CapriEngine.engineDir(getApplicationContext()), "capri-probe.jar");
            String cp = spec.optString("classpath", "");
            if (engineJar.isFile() && !cp.contains(engineJar.getAbsolutePath())) cp = engineJar.getAbsolutePath() + File.pathSeparator + cp;
            File patchJar = new File(CapriEngine.engineDir(getApplicationContext()), "capri-lwjgl-android.jar");
            if (!isLwjgl3 && patchJar.isFile() && !cp.contains(patchJar.getAbsolutePath())) cp = patchJar.getAbsolutePath() + File.pathSeparator + cp;
            jvm.add("-Djava.class.path=" + cp);

            setStage(LaunchStage.LOADING_NATIVES, "Native libraries loaded.", 70, true);
            CapriCraft.report(null, "launch", 70, "Native libraries loaded.");

            java.util.ArrayList<String> gameArgs = new java.util.ArrayList<>();
            org.json.JSONArray gArr = spec.optJSONArray("game");
            if (gArr != null) for (int i = 0; i < gArr.length(); i++) gameArgs.add(gArr.optString(i));

            // Stage 5: Initializing graphics
            setStage(LaunchStage.INITIALIZING_GRAPHICS, "Initializing graphics...", 75, true);
            CapriCraft.report(null, "launch", 75, "Initializing graphics...");

            // Wait briefly for surface to be fully ready (should already be ready at this point).
            long gfxStart = System.currentTimeMillis();
            while (!surfaceReady && System.currentTimeMillis() - gfxStart < 5000) {
                Thread.sleep(50);
            }
            if (!surfaceReady) {
                throw new RuntimeException("Graphics surface not ready.");
            }

            setStage(LaunchStage.INITIALIZING_GRAPHICS, "Graphics surface ready.", 90, true);
            CapriCraft.report(null, "launch", 90, "Graphics surface ready.");

            // Stage 6: Starting Minecraft
            setStage(LaunchStage.STARTING_MINECRAFT, "Launching Minecraft...", 95, true);
            CapriCraft.report(null, "launch", 95, "Launching Minecraft...");

            File runtimeDir = CapriEngine.runtimeDir(getApplicationContext(), javaMajor);
            File workDir = new File(CapriEngine.engineDir(getApplicationContext()), "work");
            if (!workDir.exists()) workDir.mkdirs();

            String[] jvmArgsArr = jvm.toArray(new String[0]);
            String[] gameArgsArr = gameArgs.toArray(new String[0]);

            // Log diagnostics before launch.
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

            launchStartTime.set(System.currentTimeMillis());
            // Write pre-launch diagnostics to external storage so we can
            // pull them via adb even if the native JVM launch crashes the process.
            writeLaunchDiag("PRE_LAUNCH", version, javaMajor, mainClass,
                    CapriEngine.runtimeDir(getApplicationContext(), javaMajor).getAbsolutePath(),
                    workDir.getAbsolutePath(), jvmArgsArr, gameArgsArr, spec.optBoolean("clientJarValid", false));
            int rc;
            try {
                rc = CapriJvm.launch(runtimeDir.getAbsolutePath(), workDir.getAbsolutePath(), mainClass, jvmArgsArr, gameArgsArr);
            } catch (Throwable err) {
                Log.e(TAG, "JVM launch crashed", err);
                writeLaunchDiag("NATIVE_CRASH", version, javaMajor, mainClass,
                        CapriEngine.runtimeDir(getApplicationContext(), javaMajor).getAbsolutePath(),
                        workDir.getAbsolutePath(), jvmArgsArr, gameArgsArr, spec.optBoolean("clientJarValid", false),
                        "EXCEPTION: " + err.toString());
                showError("JVM launch crashed:\n" + err.toString());
                try {
                    CapriCraft.saveCrashReportToDownloads(getApplicationContext());
                } catch (Throwable ignored) {}
                return;
            }
            long launchElapsed = System.currentTimeMillis() - launchStartTime.get();
            Log.i(TAG, "JVM exited rc=" + rc + " after " + launchElapsed + "ms");
            writeLaunchDiag("POST_LAUNCH", version, javaMajor, mainClass,
                    CapriEngine.runtimeDir(getApplicationContext(), javaMajor).getAbsolutePath(),
                    workDir.getAbsolutePath(), jvmArgsArr, gameArgsArr, spec.optBoolean("clientJarValid", false),
                    "RC=" + rc + " ELAPSED=" + launchElapsed + "ms");

            if (rc != 0) {
                handleLaunchFailure(rc, workDir);
                return;
            }

            CapriCraft.gameFinished(getApplicationContext(), 0, "");
            postStatus("Minecraft closed.", false);
        } catch (Throwable err) {
            Log.e(TAG, "launch failed", err);
            String msg = err.getMessage() == null ? String.valueOf(err) : err.getMessage();
            CapriCraft.gameFinished(getApplicationContext(), -1, msg);
            showError("Launch failed: " + msg);
        }
    }

    private void handleLaunchFailure(int rc, File workDir) {
        String tail = readLogTail(new File(workDir, "jvm.log"), 12);
        String detail;
        String title;

        if (rc == -7) {
            title = "Restart required";
            detail = "Restart Capri before switching Minecraft versions.";
        } else if (System.currentTimeMillis() - launchStartTime.get() > LAUNCH_TIMEOUT_MS) {
            title = "Launch timeout";
            detail = "Minecraft did not start within " + (LAUNCH_TIMEOUT_MS / 1000) + " seconds.";
            if (!tail.isEmpty()) detail += "\n\n" + tail;
        } else if (rc == -1) {
            title = "JVM did not start";
            detail = "JVM exit code -1. Check jvm.log:" + (tail.isEmpty() ? "" : "\n" + tail);
        } else {
            title = "Minecraft exited (" + rc + ")";
            detail = tail.isEmpty() ? "JVM log: " + new File(workDir, "jvm.log").getAbsolutePath() : tail;
        }

        // Also check for hs_err crash report.
        File hsErr = new File(workDir, "hs_err_pid" + android.os.Process.myPid() + ".log");
        if (!hsErr.isFile()) {
            // Look for any hs_err file in work dir.
            File[] hsFiles = workDir.listFiles((dir, name) -> name.startsWith("hs_err_pid") && name.endsWith(".log"));
            if (hsFiles != null && hsFiles.length > 0) hsErr = hsFiles[0];
        }
        if (hsErr != null && hsErr.isFile()) {
            String hsTail = readLogTail(hsErr, 8);
            if (!hsTail.isEmpty()) {
                detail += "\n\nCrash report:\n" + hsTail;
            }
        }

        showError(title + ":\n" + detail);
        // Save crash report to Downloads so it can be pulled via adb for diagnosis.
        try {
            CapriCraft.saveCrashReportToDownloads(getApplicationContext());
        } catch (Throwable ignored) {}
    }

    private void showError(String msg) {
        launchFinished = true;
        ui.post(() -> {
            loadingOverlay.setVisibility(View.GONE);
            errorOverlay.setVisibility(View.VISIBLE);
            if (errorDetailView != null) errorDetailView.setText(msg);
        });
        Log.e(TAG, "Launch error shown: " + msg);
    }

    private void retryLaunch() {
        if (launchFinished) {
            launchFinished = false;
            launchStarted = false;
            errorOverlay.setVisibility(View.GONE);
            loadingOverlay.setVisibility(View.VISIBLE);
            setStage(LaunchStage.PREPARING, "Preparing to launch " + currentVersion + "...", 0, true);
            Thread t = new Thread(() -> runGame(currentVersion, currentUsername, currentServer), "capri-mc-retry");
            t.setDaemon(false);
            t.start();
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

    private void setStage(LaunchStage stage, String detail, int percent, boolean indeterminate) {
        currentStage = stage;
        ui.post(() -> {
            stageView.setText(stage.label);
            statusView.setText(detail);
            pctView.setText(percent + "%");
            progressView.setIndeterminate(indeterminate);
            if (!indeterminate) {
                progressView.setProgress(percent);
            }
        });
        CapriCraft.report(null, stage.name().toLowerCase(), percent, detail);
    }

    private void postStatus(final String msg, final boolean indeterminate) {
        Log.i(TAG, msg);
        ui.post(() -> {
            boolean failed = msg.startsWith("Launch failed:") || msg.startsWith("Minecraft exited (");
            loadingOverlay.setVisibility(View.VISIBLE);
            statusView.setVisibility(View.VISIBLE);
            statusView.setText(msg);
            if (!indeterminate && !failed) {
                pctView.setText(msg.replaceAll(".*?(\\d+)%.*", "$1%"));
            }
            progressView.setVisibility(failed ? View.GONE : View.VISIBLE);
            progressView.setIndeterminate(indeterminate && !failed);
        });
    }

    // Native EGL calls this after Minecraft successfully presents its first
    // frame. Transition from launch overlay to gameplay UI.
    void onMinecraftFirstFrame() {
        launchFinished = true;
        CapriCraft.report(null, "launched", 100, "Minecraft is running");
        ui.post(() -> {
            pctView.setText("100%");
            progressView.setProgress(100);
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
        int lw = mapKey(event.getKeyCode());
        if (lw != 0) {
            boolean down = event.getAction() == KeyEvent.ACTION_DOWN;
            CapriJvm.inputKey(lw, down);
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private static int mapKey(int androidCode) {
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

    // Write launch diagnostics to external storage (accessible via adb pull)
    // so we can diagnose native crashes that kill the process before any
    // Java-level error overlay or crash report can be shown.
    private void writeLaunchDiag(String phase, String version, int javaMajor, String mainClass,
            String runtimeDir, String workDir, String[] jvmArgs, String[] gameArgs,
            boolean clientJarValid, String... extra) {
        try {
            File extDir = getExternalFilesDir(null);
            if (extDir == null) extDir = getFilesDir();
            File diagDir = new File(extDir, "capri-diag");
            if (!diagDir.exists() && !diagDir.mkdirs()) return;
            File diagFile = new File(diagDir, "launch-" + phase + ".txt");
            try (PrintWriter pw = new PrintWriter(new FileOutputStream(diagFile))) {
                pw.println("=== Capri Launch Diagnostics ===");
                pw.println("Phase: " + phase);
                pw.println("Version: " + version);
                pw.println("Java Major: " + javaMajor);
                pw.println("Main Class: " + mainClass);
                pw.println("Runtime Dir: " + runtimeDir);
                pw.println("Work Dir: " + workDir);
                pw.println("Client Jar Valid: " + clientJarValid);
                pw.println("JVM Args:");
                for (String a : jvmArgs) pw.println("  " + a);
                pw.println("Game Args:");
                for (String a : gameArgs) pw.println("  " + a);
                if (extra.length > 0) {
                    pw.println("Extra:");
                    for (String e : extra) pw.println("  " + e);
                }
                pw.println("=== End ===");
            }
        } catch (Throwable ignored) {}
    }
}
