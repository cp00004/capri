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
    private Button editLayoutBtn;
    private Button mouseToggleBtn;
    private View virtualCursorView;
    private View crosshairView;
    private boolean virtualMouseEnabled = false;
    private float cursorX = 0f;
    private float cursorY = 0f;
    private boolean cursorInitialized = false;
    private float touchDownX = 0f;
    private float touchDownY = 0f;
    private float touchLastX = 0f;
    private float touchLastY = 0f;
    private boolean touchMoved = false;
    private boolean longPressFired = false;
    // Mouse (virtual cursor) mode: time of the last tap, used to detect a
    // double-tap that performs the click at the cursor position.
    private long lastVirtualTapTime = 0L;
    private long touchDownTime = 0L;
    private long lastTapTime = 0L;
    private LinearLayout editToolbar;
    private TextView editScaleLabel;
    private Button joyToggleBtn;
    private View dpadView;
    private View joystickView;
    private boolean useJoystick = false;
    private boolean joyW = false, joyA = false, joyS = false, joyD = false;
    private boolean editLayoutMode = false;
    private boolean directMouseDown = false;
    private float directDownX = 0f;
    private float directDownY = 0f;
    private float directLastX = 0f;
    private float directLastY = 0f;
    private boolean directMoved = false;
    private View selectedControlGroup = null;
    private final java.util.List<View> controlGroups = new java.util.ArrayList<>();
    private final java.util.Map<View, String> controlGroupIds = new java.util.HashMap<>();
    private final java.util.List<Button> styleButtons = new java.util.ArrayList<>();
    private int customBtnFillRgb = 0x0B0E14;
    private int customBtnStrokeRgb = 0xFFFFFF;
    private int customBtnOpacityPct = 55;
    private static final String PREFS_TOUCH_LAYOUT = "capri_touch_layout";
    private Button retryBtn;
    private TextView errorDetailView;
    private boolean hudVisible = true;
    private boolean sprintOn = false;
    private boolean sneakOn = false;
    private volatile boolean surfaceReady = false;
    private volatile boolean launchStarted = false;
    private volatile boolean launchFinished = false;
    // Once the game view is revealed, the custom launch overlay must never cover
    // the Minecraft window again (even if the native first-frame callback is
    // never delivered on this device).
    private volatile boolean gameViewRevealed = false;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable longPressRunnable = () -> {
        if (virtualMouseEnabled && !touchMoved) {
            longPressFired = true;
            fireRightClickAt(cursorX, cursorY);
        }
    };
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

        // ---- Launch overlay (transparent background so game/splash shows by default) ----
        loadingOverlay = new FrameLayout(this);
        loadingOverlay.setBackgroundColor(Color.TRANSPARENT);
        loadingOverlay.setClickable(false);
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setBackgroundColor(0xAA101010);
        panel.setPadding(40, 28, 40, 28);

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
            // Must match CapriCraft.launchSpec's lwjgl3-natives-<version> directory,
            // which holds the Android-bionic liblwjgl.so extracted from Mojo's
            // substitutions.json. A different directory makes LWJGL load desktop
            // glibc natives (UnsatisfiedLinkError: Failed to locate liblwjgl.so).
            File lwjglNativesDir = new File(CapriCraft.root(getApplicationContext()), "lwjgl3-natives-" + currentVersion);
            if (isLwjgl3 && !lwjglNativesDir.exists()) lwjglNativesDir.mkdirs();

            if (isLwjgl3) {
                // Remove stale desktop glibc LWJGL3 extractions so LWJGL cannot
                // accidentally load them instead of the Android-bionic natives.
                File tmpDir = new File(CapriCraft.root(getApplicationContext()), "tmp");
                File[] stale = tmpDir.listFiles();
                if (stale != null) {
                    for (File f : stale) {
                        String n = f.getName();
                        if (n.startsWith("3.") || n.startsWith("lwjgl_") || n.equals(".lwjgl")) {
                            deleteRecursive(f);
                        }
                    }
                }
            }

            // Copy bundled native libs from APK nativeLibraryDir into lwjglNativesDir
            // so LWJGL3 always loads the latest APK binaries (not stale cached copies).
            if (isLwjgl3) {
                String[] bundled = { "libopenal.so", "libglfw.so", "libmobileglues.so", "libcapri_gl3.so", "libglshim.so", "libgl4es_114.so", "libfreetype.so" };
                for (String name : bundled) {
                    File src = new File(nativeDir, name);
                    File dst = new File(lwjglNativesDir, name);
                    if (src.isFile() && (!dst.isFile() || dst.length() != src.length() || name.equals("libglfw.so") || name.equals("libmobileglues.so") || name.equals("libglshim.so") || name.equals("libcapri_gl3.so"))) {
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
                        jvm.set(i, "-Djava.library.path=" + lwjglNativesDir.getAbsolutePath() + File.pathSeparator + nativeDir);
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
            // The custom "Launching Minecraft..." overlay must never stay on top
            // of the game. Reveal the in-game view (controls + Minecraft window)
            // shortly after the native JVM starts, so the player always lands in
            // the Minecraft launcher screen even if the native first-frame
            // callback is not delivered on this device.
            ui.postDelayed(this::revealGameView, 2500);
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
            // The JVM returned (game closed) - make sure the game view is shown
            // rather than dropping the player back onto the launch overlay.
            revealGameView();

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

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) deleteRecursive(c);
            }
        }
        f.delete();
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
            // Never re-cover the running game with the launch overlay.
            if (!gameViewRevealed) loadingOverlay.setVisibility(View.VISIBLE);
            if (gameViewRevealed) return;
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
        revealGameView();
    }

    // Hide the custom "Launching Minecraft..." overlay and show the in-game
    // controls over the Minecraft window. Idempotent, and safe to call from any
    // thread. Called by the native first-frame callback AND as a fallback when
    // the JVM starts, so the player is never left staring at a stuck 95% screen.
    private void revealGameView() {
        if (gameViewRevealed) return;
        gameViewRevealed = true;
        launchFinished = true;
        CapriCraft.report(null, "launched", 100, "Minecraft is running");
        ui.post(() -> {
            if (isFinishing()) return;
            if (pctView != null) pctView.setText("100%");
            if (progressView != null) {
                progressView.setIndeterminate(false);
                progressView.setProgress(100);
            }
            if (loadingOverlay != null) loadingOverlay.setVisibility(View.GONE);
            if (controlsOverlay != null) controlsOverlay.setVisibility(View.VISIBLE);
            if (hudToggleBtn != null) hudToggleBtn.setVisibility(View.VISIBLE);
            if (editLayoutBtn != null) editLayoutBtn.setVisibility(View.VISIBLE);
            if (mouseToggleBtn != null) mouseToggleBtn.setVisibility(View.VISIBLE);
            if (virtualCursorView != null) {
                virtualCursorView.setVisibility(virtualMouseEnabled ? View.VISIBLE : View.GONE);
            }
            if (crosshairView != null) {
                crosshairView.setVisibility(virtualMouseEnabled ? View.GONE : View.VISIBLE);
            }
        });
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private Button makeControlButton(String label, int bgColor) {
        Button b = new Button(this);
        b.setText(label);
        b.setTextColor(0xFFF3F4F6);
        b.setTextSize(10.5f);
        b.setAllCaps(false);
        b.setPadding(dp(2), dp(2), dp(2), dp(2));
        b.setMinWidth(0);
        b.setMinHeight(0);
        b.setMinimumWidth(0);
        b.setMinimumHeight(0);
        b.setFocusable(false);
        b.setFocusableInTouchMode(false);
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(bgColor);
        gd.setCornerRadius(dp(6));
        gd.setStroke(dp(1), 0x44FFFFFF);
        b.setBackground(gd);
        b.setTag(Integer.valueOf(bgColor));
        styleButtons.add(b);
        return b;
    }

    private void applyCustomButtonStyle() {
        int alpha = Math.round(Math.max(10, Math.min(100, customBtnOpacityPct)) * 2.55f);
        int fill = (alpha << 24) | (customBtnFillRgb & 0xFFFFFF);
        int strokeAlpha = Math.min(255, alpha + 45);
        int stroke = (strokeAlpha << 24) | (customBtnStrokeRgb & 0xFFFFFF);
        for (Button b : styleButtons) {
            if (b == null || b == mouseToggleBtn || b == editLayoutBtn || b == hudToggleBtn) continue;
            if (b.getBackground() instanceof GradientDrawable) {
                GradientDrawable gd = (GradientDrawable) b.getBackground();
                gd.setColor(fill);
                gd.setStroke(dp(1), stroke);
            }
        }
        getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE).edit()
                .putInt("style_fill_rgb", customBtnFillRgb)
                .putInt("style_stroke_rgb", customBtnStrokeRgb)
                .putInt("style_opacity_pct", customBtnOpacityPct)
                .putBoolean("style_custom_on", true)
                .apply();
    }

    private void loadCustomButtonStyle() {
        android.content.SharedPreferences sp = getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE);
        if (!sp.getBoolean("style_custom_on", false)) return;
        customBtnFillRgb = sp.getInt("style_fill_rgb", 0x0B0E14);
        customBtnStrokeRgb = sp.getInt("style_stroke_rgb", 0xFFFFFF);
        customBtnOpacityPct = sp.getInt("style_opacity_pct", 55);
        applyCustomButtonStyle();
    }

    private void showButtonStyleDialog() {
        android.app.AlertDialog.Builder builder = new android.app.AlertDialog.Builder(this);
        android.widget.ScrollView sv = new android.widget.ScrollView(this);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(16), dp(14), dp(16), dp(10));
        box.setBackgroundColor(0xFF101622);

        TextView title = new TextView(this);
        title.setText("Button Style");
        title.setTextColor(Color.WHITE);
        title.setTextSize(16f);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        box.addView(title);

        final int[] presets = new int[] { 0x0B0E14, 0x1E293B, 0x38BDF8, 0x10B981, 0xF43F5E, 0xF59E0B, 0xA855F7, 0xFFFFFF };

        TextView fillLbl = new TextView(this);
        fillLbl.setText("Button Color");
        fillLbl.setTextColor(0xFFD1D5DB);
        fillLbl.setPadding(0, dp(12), 0, dp(6));
        box.addView(fillLbl);
        LinearLayout fillRow = new LinearLayout(this);
        for (int c : presets) {
            View sw = new View(this);
            GradientDrawable sg = new GradientDrawable();
            sg.setColor(0xFF000000 | c);
            sg.setCornerRadius(dp(6));
            sg.setStroke(dp(1), 0x88FFFFFF);
            sw.setBackground(sg);
            LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(dp(30), dp(30));
            slp.rightMargin = dp(6);
            final int rgb = c;
            sw.setOnClickListener(v -> { customBtnFillRgb = rgb; applyCustomButtonStyle(); });
            fillRow.addView(sw, slp);
        }
        box.addView(fillRow);

        TextView strokeLbl = new TextView(this);
        strokeLbl.setText("Outline Color");
        strokeLbl.setTextColor(0xFFD1D5DB);
        strokeLbl.setPadding(0, dp(12), 0, dp(6));
        box.addView(strokeLbl);
        LinearLayout strokeRow = new LinearLayout(this);
        for (int c : presets) {
            View sw = new View(this);
            GradientDrawable sg = new GradientDrawable();
            sg.setColor(0xFF000000 | c);
            sg.setCornerRadius(dp(6));
            sg.setStroke(dp(1), 0x88FFFFFF);
            sw.setBackground(sg);
            LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(dp(30), dp(30));
            slp.rightMargin = dp(6);
            final int rgb = c;
            sw.setOnClickListener(v -> { customBtnStrokeRgb = rgb; applyCustomButtonStyle(); });
            strokeRow.addView(sw, slp);
        }
        box.addView(strokeRow);

        // Custom Hex input for Fill & Outline
        LinearLayout hexRow = new LinearLayout(this);
        hexRow.setOrientation(LinearLayout.HORIZONTAL);
        hexRow.setPadding(0, dp(10), 0, 0);
        final android.widget.EditText fillHex = new android.widget.EditText(this);
        fillHex.setHint("#0B0E14");
        fillHex.setText(String.format("#%06X", customBtnFillRgb & 0xFFFFFF));
        fillHex.setTextColor(Color.WHITE);
        fillHex.setHintTextColor(0x88FFFFFF);
        fillHex.setTextSize(12f);
        final android.widget.EditText strokeHex = new android.widget.EditText(this);
        strokeHex.setHint("#FFFFFF");
        strokeHex.setText(String.format("#%06X", customBtnStrokeRgb & 0xFFFFFF));
        strokeHex.setTextColor(Color.WHITE);
        strokeHex.setHintTextColor(0x88FFFFFF);
        strokeHex.setTextSize(12f);
        hexRow.addView(fillHex, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        hexRow.addView(strokeHex, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        box.addView(hexRow);

        final TextView opLbl = new TextView(this);
        opLbl.setText("Opacity: " + customBtnOpacityPct + "%");
        opLbl.setTextColor(0xFFD1D5DB);
        opLbl.setPadding(0, dp(12), 0, dp(4));
        box.addView(opLbl);
        android.widget.SeekBar opBar = new android.widget.SeekBar(this);
        opBar.setMax(90); // 10..100
        opBar.setProgress(Math.max(0, Math.min(90, customBtnOpacityPct - 10)));
        opBar.setOnSeekBarChangeListener(new android.widget.SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(android.widget.SeekBar sb, int progress, boolean fromUser) {
                customBtnOpacityPct = progress + 10;
                opLbl.setText("Opacity: " + customBtnOpacityPct + "%");
                applyCustomButtonStyle();
            }
            @Override public void onStartTrackingTouch(android.widget.SeekBar sb) {}
            @Override public void onStopTrackingTouch(android.widget.SeekBar sb) {}
        });
        box.addView(opBar);

        sv.addView(box);
        builder.setView(sv);
        builder.setPositiveButton("Apply Hex", (d, w) -> {
            try { customBtnFillRgb = Color.parseColor(fillHex.getText().toString().trim()) & 0xFFFFFF; } catch (Throwable ignored) {}
            try { customBtnStrokeRgb = Color.parseColor(strokeHex.getText().toString().trim()) & 0xFFFFFF; } catch (Throwable ignored) {}
            applyCustomButtonStyle();
        });
        builder.setNeutralButton("Reset", (d, w) -> {
            customBtnFillRgb = 0x0B0E14;
            customBtnStrokeRgb = 0xFFFFFF;
            customBtnOpacityPct = 55;
            applyCustomButtonStyle();
        });
        builder.setNegativeButton("Close", null);
        android.app.AlertDialog dlg = builder.show();
        if (dlg != null && dlg.getWindow() != null) {
            dlg.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xF5101622));
        }
    }

    private void addEditableControl(String id, View child, int wDp, int hDp,
                                    int gravity, int mLeftDp, int mTopDp, int mRightDp, int mBottomDp) {
        FrameLayout wrapper = new FrameLayout(this) {
            @Override
            public boolean onInterceptTouchEvent(MotionEvent ev) {
                return editLayoutMode;
            }
        };
        wrapper.addView(child, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(dp(wDp), dp(hDp), gravity);
        lp.setMargins(dp(mLeftDp), dp(mTopDp), dp(mRightDp), dp(mBottomDp));
        controlsOverlay.addView(wrapper, lp);
        registerControlGroup(wrapper, id);
    }

    private void addEditableKeyBtn(String id, String label, int lwjglKey, int bgColor,
                                   int wDp, int hDp, int gravity, int mLeftDp, int mTopDp, int mRightDp, int mBottomDp) {
        Button b = makeControlButton(label, bgColor);
        bindKeyButton(b, lwjglKey);
        addEditableControl(id, b, wDp, hDp, gravity, mLeftDp, mTopDp, mRightDp, mBottomDp);
    }

    private void addEditableMouseBtn(String id, String label, int mouseBtn, int bgColor,
                                     int wDp, int hDp, int gravity, int mLeftDp, int mTopDp, int mRightDp, int mBottomDp) {
        Button b = makeControlButton(label, bgColor);
        bindMouseButton(b, mouseBtn);
        addEditableControl(id, b, wDp, hDp, gravity, mLeftDp, mTopDp, mRightDp, mBottomDp);
    }

    private void toggleSoftKeyboard() {
        try {
            android.view.inputmethod.InputMethodManager imm =
                    (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (imm != null && surfaceView != null) {
                surfaceView.setFocusableInTouchMode(true);
                surfaceView.requestFocus();
                imm.toggleSoftInput(android.view.inputmethod.InputMethodManager.SHOW_FORCED, 0);
            }
        } catch (Throwable ignored) {}
    }

    private void bindKeyButton(Button b, final int lwjglKey) {
        b.setOnTouchListener((v, ev) -> {
            if (editLayoutMode) return false;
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
            if (editLayoutMode) return false;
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

        // Dark translucent tile palette matching the user's reference layout
        final int TILE = 0x7A0B0E14;
        final int TILE_ATK = 0x88DC2626;
        final int TILE_USE = 0x880284C7;
        final int TILE_JMP = 0x8810B981;
        final int TILE_HI = 0x88182232;

        // ---- Top-left utility grid (each button independently movable/resizable) ----
        // Row 1: F1, F3, F4, KEYBOARD, TAB
        addEditableKeyBtn("f1", "F1", 59, TILE, 42, 32, Gravity.TOP | Gravity.START, 8, 8, 0, 0);
        addEditableKeyBtn("f3", "F3", 61, TILE, 42, 32, Gravity.TOP | Gravity.START, 52, 8, 0, 0);
        addEditableKeyBtn("f4", "F4", 62, TILE, 42, 32, Gravity.TOP | Gravity.START, 96, 8, 0, 0);
        Button kbBtn = makeControlButton("KEY", TILE);
        kbBtn.setOnClickListener(v -> { if (!editLayoutMode) toggleSoftKeyboard(); });
        addEditableControl("keyboard", kbBtn, 46, 32, Gravity.TOP | Gravity.START, 140, 8, 0, 0);
        addEditableKeyBtn("tab", "TAB", 15, TILE, 44, 32, Gravity.TOP | Gravity.START, 188, 8, 0, 0);

        // Row 2: F5, CHAT (T), ESC, F6
        addEditableKeyBtn("f5", "F5", 63, TILE, 42, 32, Gravity.TOP | Gravity.START, 8, 42, 0, 0);
        addEditableKeyBtn("chat", "CHAT", 20, TILE, 46, 32, Gravity.TOP | Gravity.START, 52, 42, 0, 0);
        addEditableKeyBtn("esc", "ESC", 1, TILE, 46, 32, Gravity.TOP | Gravity.START, 100, 42, 0, 0);
        addEditableKeyBtn("f6", "F6", 64, TILE, 42, 32, Gravity.TOP | Gravity.START, 148, 42, 0, 0);

        // Row 3 (left edge): INV & OFFHAND
        addEditableKeyBtn("inv", "INV", 18, TILE, 54, 32, Gravity.TOP | Gravity.START, 8, 76, 0, 0);
        addEditableKeyBtn("offhand", "OFFHAND", 33, TILE, 66, 32, Gravity.TOP | Gravity.START, 8, 110, 0, 0);

        // ---- Top-right utility buttons (below MOUSE/EDIT/HUD bar) ----
        addEditableMouseBtn("mid", "MID", 2, TILE, 48, 32, Gravity.TOP | Gravity.END, 0, 48, 8, 0);

        // ---- Bottom-left Movement Control (Arrow D-Pad OR Roblox-style Joystick) ----
        FrameLayout moveContainer = new FrameLayout(this);
        GridLayout dpad = new GridLayout(this);
        dpad.setColumnCount(3);
        dpad.setRowCount(3);
        int btnSize = dp(46);
        int gap = dp(3);
        Button up = makeControlButton("▲", TILE_HI); bindKeyButton(up, 17);
        Button left = makeControlButton("◀", TILE_HI); bindKeyButton(left, 30);
        Button right = makeControlButton("▶", TILE_HI); bindKeyButton(right, 32);
        Button down = makeControlButton("▼", TILE_HI); bindKeyButton(down, 31);
        dpad.addView(up, gridLp(1, 0, 1, btnSize, btnSize, gap));
        dpad.addView(left, gridLp(0, 1, 1, btnSize, btnSize, gap));
        dpad.addView(right, gridLp(2, 1, 1, btnSize, btnSize, gap));
        dpad.addView(down, gridLp(1, 2, 1, btnSize, btnSize, gap));
        dpadView = dpad;
        moveContainer.addView(dpadView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        joystickView = new View(this) {
            private final android.graphics.Paint outerFill = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            private final android.graphics.Paint outerStroke = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            private final android.graphics.Paint knobFill = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            private final android.graphics.Paint knobStroke = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            private float knobX = 0f, knobY = 0f;
            private boolean active = false;
            {
                outerFill.setColor(0x440B0E14);
                outerStroke.setColor(0x88FFFFFF);
                outerStroke.setStyle(android.graphics.Paint.Style.STROKE);
                outerStroke.setStrokeWidth(2f * getResources().getDisplayMetrics().density);
                knobFill.setColor(0xCCFFFFFF);
                knobStroke.setColor(0x88000000);
                knobStroke.setStyle(android.graphics.Paint.Style.STROKE);
                knobStroke.setStrokeWidth(1.5f * getResources().getDisplayMetrics().density);
            }
            @Override
            protected void onDraw(android.graphics.Canvas canvas) {
                super.onDraw(canvas);
                float cx = getWidth() * 0.5f;
                float cy = getHeight() * 0.5f;
                float r = Math.min(cx, cy) - dp(4);
                if (r <= 0) return;
                canvas.drawCircle(cx, cy, r, outerFill);
                canvas.drawCircle(cx, cy, r, outerStroke);
                float kr = r * 0.40f;
                float kx = active ? cx + knobX : cx;
                float ky = active ? cy + knobY : cy;
                canvas.drawCircle(kx, ky, kr, knobFill);
                canvas.drawCircle(kx, ky, kr, knobStroke);
            }
            @Override
            public boolean onTouchEvent(MotionEvent ev) {
                if (editLayoutMode) return false;
                float cx = getWidth() * 0.5f;
                float cy = getHeight() * 0.5f;
                float maxR = Math.max(1f, Math.min(cx, cy) * 0.62f);
                switch (ev.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                    case MotionEvent.ACTION_MOVE: {
                        active = true;
                        float dx = ev.getX() - cx;
                        float dy = ev.getY() - cy;
                        float dist = (float) Math.hypot(dx, dy);
                        if (dist > maxR) {
                            dx = dx / dist * maxR;
                            dy = dy / dist * maxR;
                        }
                        knobX = dx;
                        knobY = dy;
                        float nx = dx / maxR;
                        float ny = dy / maxR;
                        setJoyKey(17, ny < -0.22f, 0); // W
                        setJoyKey(31, ny > 0.22f, 1);  // S
                        setJoyKey(30, nx < -0.22f, 2); // A
                        setJoyKey(32, nx > 0.22f, 3);  // D
                        invalidate();
                        return true;
                    }
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        active = false;
                        knobX = 0f;
                        knobY = 0f;
                        setJoyKey(17, false, 0);
                        setJoyKey(31, false, 1);
                        setJoyKey(30, false, 2);
                        setJoyKey(32, false, 3);
                        invalidate();
                        return true;
                    default:
                        return true;
                }
            }
        };
        useJoystick = getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE).getBoolean("use_joystick", false);
        dpadView.setVisibility(useJoystick ? View.GONE : View.VISIBLE);
        joystickView.setVisibility(useJoystick ? View.VISIBLE : View.GONE);
        moveContainer.addView(joystickView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        int dpadDim = 46 * 3 + 3 * 2;
        addEditableControl("dpad", moveContainer, dpadDim, dpadDim, Gravity.BOTTOM | Gravity.START, 14, 0, 0, 56);

        // Separate RUN, SNEAK, DROP buttons on left
        Button runBtn = makeControlButton("RUN", TILE);
        runBtn.setOnClickListener(v -> {
            if (editLayoutMode) return;
            sprintOn = !sprintOn;
            CapriJvm.inputKey(29, sprintOn);
            ((GradientDrawable) v.getBackground()).setColor(sprintOn ? 0xCC10B981 : TILE);
        });
        addEditableControl("run", runBtn, 50, 34, Gravity.BOTTOM | Gravity.START, 162, 0, 0, 108);

        Button sneakBtn = makeControlButton("SNEAK", TILE);
        sneakBtn.setOnClickListener(v -> {
            if (editLayoutMode) return;
            sneakOn = !sneakOn;
            CapriJvm.inputKey(42, sneakOn);
            ((GradientDrawable) v.getBackground()).setColor(sneakOn ? 0xCC0EA5E9 : TILE);
        });
        addEditableControl("sneak", sneakBtn, 56, 34, Gravity.BOTTOM | Gravity.START, 162, 0, 0, 70);

        addEditableKeyBtn("drop", "DROP", 16, TILE, 54, 34, Gravity.BOTTOM | Gravity.START, 12, 0, 0, 12);

        // ---- Bottom-right Action buttons (each individually movable/resizable) ----
        addEditableMouseBtn("atk", "ATK", 0, TILE_ATK, 60, 48, Gravity.BOTTOM | Gravity.END, 0, 0, 76, 108);
        Button useBtn = makeControlButton("USE", TILE_USE);
        useBtn.setOnTouchListener((v, ev) -> {
            if (editLayoutMode) return false;
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    v.setAlpha(0.65f);
                    // In MOUSE mode on a menu, USE left-clicks the hovered button.
                    // In-game, USE acts as normal right-click (place block / use item).
                    if (virtualMouseEnabled && !CapriJvm.isCursorGrabbed()) {
                        fireLeftClickAt(cursorX, cursorY);
                    } else {
                        CapriJvm.inputMouseButton(1, true);
                    }
                    return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    v.setAlpha(1f);
                    if (!(virtualMouseEnabled && !CapriJvm.isCursorGrabbed())) {
                        CapriJvm.inputMouseButton(1, false);
                    }
                    return true;
                default:
                    return false;
            }
        });
        addEditableControl("use", useBtn, 60, 48, Gravity.BOTTOM | Gravity.END, 0, 0, 12, 108);
        addEditableKeyBtn("jump", "JUMP", 57, TILE_JMP, 124, 46, Gravity.BOTTOM | Gravity.END, 0, 0, 12, 56);

        // ---- Individual 1–9 Hotbar buttons (each movable & resizable separately!) ----
        int slotW = 34;
        int slotGap = 3;
        int totalHotbarW = 9 * slotW + 8 * slotGap;
        int startOff = -totalHotbarW / 2 + slotW / 2;
        for (int s = 1; s <= 9; s++) {
            final int keyCode = s + 1; // LWJGL KEY_1=2 .. KEY_9=10
            int cxOff = startOff + (s - 1) * (slotW + slotGap);
            int ml = cxOff >= 0 ? cxOff * 2 : 0;
            int mr = cxOff < 0 ? (-cxOff) * 2 : 0;
            addEditableKeyBtn("hb" + s, String.valueOf(s), keyCode, TILE, slotW, 34,
                    Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL, ml, 0, mr, 10);
        }

        root.addView(controlsOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        controlsOverlay.post(() -> { loadTouchLayout(); loadCustomButtonStyle(); });

        // Always-visible MOUSE, EDIT & HUD buttons in top-right
        LinearLayout topRight = new LinearLayout(this);
        topRight.setOrientation(LinearLayout.HORIZONTAL);
        topRight.setGravity(Gravity.CENTER_VERTICAL);

        virtualMouseEnabled = getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE)
                .getBoolean("virtual_mouse", false);

        mouseToggleBtn = makeControlButton("MOUSE", virtualMouseEnabled ? 0xCC10B981 : 0x99121722);
        mouseToggleBtn.setVisibility(View.GONE);
        mouseToggleBtn.setOnClickListener(v -> setVirtualMouseEnabled(!virtualMouseEnabled));
        LinearLayout.LayoutParams mouseLp = new LinearLayout.LayoutParams(dp(62), dp(34));
        mouseLp.rightMargin = dp(6);
        topRight.addView(mouseToggleBtn, mouseLp);

        editLayoutBtn = makeControlButton("EDIT", 0x99121722);
        editLayoutBtn.setVisibility(View.GONE);
        editLayoutBtn.setOnClickListener(v -> setEditLayoutMode(!editLayoutMode));
        LinearLayout.LayoutParams editLp = new LinearLayout.LayoutParams(dp(52), dp(34));
        editLp.rightMargin = dp(6);
        topRight.addView(editLayoutBtn, editLp);

        hudToggleBtn = makeControlButton("HUD", 0x99121722);
        hudToggleBtn.setVisibility(View.GONE);
        hudToggleBtn.setOnClickListener(v -> {
            hudVisible = !hudVisible;
            controlsOverlay.setVisibility(hudVisible ? View.VISIBLE : View.GONE);
        });
        LinearLayout.LayoutParams hudBtnLp = new LinearLayout.LayoutParams(dp(52), dp(34));
        topRight.addView(hudToggleBtn, hudBtnLp);

        // Mojo-style virtual PC cursor arrow (non-interactive overlay)
        virtualCursorView = new View(this) {
            private final android.graphics.Paint fill = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            private final android.graphics.Paint stroke = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            private final android.graphics.Path arrow = new android.graphics.Path();
            {
                fill.setColor(Color.WHITE);
                fill.setStyle(android.graphics.Paint.Style.FILL);
                stroke.setColor(0xEE000000);
                stroke.setStyle(android.graphics.Paint.Style.STROKE);
                stroke.setStrokeWidth(1.6f * getResources().getDisplayMetrics().density);
                stroke.setStrokeJoin(android.graphics.Paint.Join.ROUND);
            }
            @Override
            protected void onDraw(android.graphics.Canvas canvas) {
                super.onDraw(canvas);
                if (!virtualMouseEnabled || !cursorInitialized) return;
                float s = dp(1);
                arrow.reset();
                arrow.moveTo(cursorX, cursorY);
                arrow.lineTo(cursorX, cursorY + 20f * s);
                arrow.lineTo(cursorX + 5.5f * s, cursorY + 15.5f * s);
                arrow.lineTo(cursorX + 9.5f * s, cursorY + 23f * s);
                arrow.lineTo(cursorX + 12.5f * s, cursorY + 21.5f * s);
                arrow.lineTo(cursorX + 8.5f * s, cursorY + 14f * s);
                arrow.lineTo(cursorX + 14.5f * s, cursorY + 14f * s);
                arrow.close();
                canvas.drawPath(arrow, fill);
                canvas.drawPath(arrow, stroke);
            }
        };
        virtualCursorView.setClickable(false);
        virtualCursorView.setFocusable(false);
        virtualCursorView.setVisibility(View.GONE);
        root.addView(virtualCursorView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        // Centered '+' crosshair for singleplayer / multiplayer when MOUSE cursor is off
        crosshairView = new View(this) {
            private final android.graphics.Paint outline = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            private final android.graphics.Paint inner = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            {
                float d = getResources().getDisplayMetrics().density;
                outline.setColor(0xAA000000);
                outline.setStrokeWidth(3.6f * d);
                outline.setStrokeCap(android.graphics.Paint.Cap.ROUND);
                inner.setColor(0xEEFFFFFF);
                inner.setStrokeWidth(1.8f * d);
                inner.setStrokeCap(android.graphics.Paint.Cap.ROUND);
            }
            @Override
            protected void onDraw(android.graphics.Canvas canvas) {
                super.onDraw(canvas);
                if (virtualMouseEnabled || editLayoutMode) return;
                float cx = getWidth() * 0.5f;
                float cy = getHeight() * 0.5f;
                float arm = 7.5f * getResources().getDisplayMetrics().density;
                canvas.drawLine(cx - arm, cy, cx + arm, cy, outline);
                canvas.drawLine(cx, cy - arm, cx, cy + arm, outline);
                canvas.drawLine(cx - arm, cy, cx + arm, cy, inner);
                canvas.drawLine(cx, cy - arm, cx, cy + arm, inner);
            }
        };
        crosshairView.setClickable(false);
        crosshairView.setFocusable(false);
        crosshairView.setVisibility(View.GONE);
        root.addView(crosshairView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        FrameLayout.LayoutParams trLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
        trLp.setMargins(0, dp(10), dp(12), 0);
        root.addView(topRight, trLp);

        // Compact floating toolbar shown only while dragging/resizing control groups
        editToolbar = new LinearLayout(this);
        editToolbar.setOrientation(LinearLayout.HORIZONTAL);
        editToolbar.setGravity(Gravity.CENTER_VERTICAL);
        editToolbar.setPadding(dp(8), dp(6), dp(8), dp(6));
        GradientDrawable tbBg = new GradientDrawable();
        tbBg.setColor(0xE6101622);
        tbBg.setCornerRadius(dp(12));
        tbBg.setStroke(dp(1), 0xAA38BDF8);
        editToolbar.setBackground(tbBg);
        editToolbar.setVisibility(View.GONE);

        Button minusBtn = makeControlButton("-", 0x991E293B);
        minusBtn.setOnClickListener(v -> adjustSelectedScale(-0.1f));
        editScaleLabel = new TextView(this);
        editScaleLabel.setText("100%");
        editScaleLabel.setTextColor(Color.WHITE);
        editScaleLabel.setTextSize(11f);
        editScaleLabel.setPadding(dp(8), 0, dp(8), 0);
        Button plusBtn = makeControlButton("+", 0x991E293B);
        plusBtn.setOnClickListener(v -> adjustSelectedScale(0.1f));
        Button styleBtn = makeControlButton("STYLE", 0xCC0284C7);
        styleBtn.setOnClickListener(v -> showButtonStyleDialog());
        joyToggleBtn = makeControlButton(useJoystick ? "PAD" : "JOY", 0xCC7C3AED);
        joyToggleBtn.setOnClickListener(v -> toggleJoystickMode());
        Button resetBtn = makeControlButton("RESET", 0x99DC2626);
        resetBtn.setOnClickListener(v -> resetTouchLayout());
        Button doneBtn = makeControlButton("DONE", 0xCC10B981);
        doneBtn.setOnClickListener(v -> setEditLayoutMode(false));

        LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(dp(36), dp(32));
        sLp.rightMargin = dp(4);
        LinearLayout.LayoutParams stLp = new LinearLayout.LayoutParams(dp(56), dp(32));
        stLp.leftMargin = dp(8);
        stLp.rightMargin = dp(4);
        LinearLayout.LayoutParams jLp = new LinearLayout.LayoutParams(dp(46), dp(32));
        jLp.rightMargin = dp(4);
        LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(dp(56), dp(32));
        rLp.rightMargin = dp(4);
        LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(dp(56), dp(32));

        editToolbar.addView(minusBtn, sLp);
        editToolbar.addView(editScaleLabel);
        editToolbar.addView(plusBtn, new LinearLayout.LayoutParams(dp(36), dp(32)));
        editToolbar.addView(styleBtn, stLp);
        editToolbar.addView(joyToggleBtn, jLp);
        editToolbar.addView(resetBtn, rLp);
        editToolbar.addView(doneBtn, dLp);

        FrameLayout.LayoutParams etLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        etLp.setMargins(0, dp(10), 0, 0);
        root.addView(editToolbar, etLp);
    }

    private View wrapDraggableGroup(FrameLayout overlay, View child) {
        FrameLayout.LayoutParams origLp = (FrameLayout.LayoutParams) child.getLayoutParams();
        overlay.removeView(child);
        FrameLayout wrapper = new FrameLayout(this) {
            @Override
            public boolean onInterceptTouchEvent(MotionEvent ev) {
                return editLayoutMode;
            }
        };
        FrameLayout.LayoutParams innerLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT);
        wrapper.addView(child, innerLp);
        overlay.addView(wrapper, origLp);
        return wrapper;
    }

    private void registerControlGroup(final View group, final String id) {
        controlGroups.add(group);
        controlGroupIds.put(group, id);
        group.setOnTouchListener(new View.OnTouchListener() {
            private float downRawX, downRawY, startTransX, startTransY;

            @Override
            public boolean onTouch(View v, MotionEvent ev) {
                if (!editLayoutMode) return false;
                switch (ev.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        selectControlGroup(v);
                        downRawX = ev.getRawX();
                        downRawY = ev.getRawY();
                        startTransX = v.getTranslationX();
                        startTransY = v.getTranslationY();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float nx = startTransX + (ev.getRawX() - downRawX);
                        float ny = startTransY + (ev.getRawY() - downRawY);
                        v.setTranslationX(nx);
                        v.setTranslationY(ny);
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        saveTouchLayout();
                        return true;
                    default:
                        return true;
                }
            }
        });
    }

    private void selectControlGroup(View group) {
        selectedControlGroup = group;
        updateEditHighlights();
        if (editScaleLabel != null && group != null) {
            editScaleLabel.setText(Math.round(group.getScaleX() * 100f) + "%");
        }
    }

    private void updateEditHighlights() {
        for (View g : controlGroups) {
            if (!editLayoutMode) {
                g.setBackground(null);
            } else {
                GradientDrawable gd = new GradientDrawable();
                gd.setColor(g == selectedControlGroup ? 0x2638BDF8 : 0x14FFFFFF);
                gd.setCornerRadius(dp(12));
                gd.setStroke(dp(g == selectedControlGroup ? 2 : 1),
                        g == selectedControlGroup ? 0xFF38BDF8 : 0x88FFFFFF, dp(6), dp(4));
                g.setBackground(gd);
            }
        }
    }

    private void setEditLayoutMode(boolean enabled) {
        editLayoutMode = enabled;
        if (enabled && !hudVisible) {
            hudVisible = true;
            if (controlsOverlay != null) controlsOverlay.setVisibility(View.VISIBLE);
        }
        if (editToolbar != null) editToolbar.setVisibility(enabled ? View.VISIBLE : View.GONE);
        if (editLayoutBtn != null) editLayoutBtn.setText(enabled ? "DONE" : "EDIT");
        if (enabled && selectedControlGroup == null && !controlGroups.isEmpty()) {
            selectedControlGroup = controlGroups.get(1); // default to dpad
        }
        if (enabled && selectedControlGroup != null && editScaleLabel != null) {
            editScaleLabel.setText(Math.round(selectedControlGroup.getScaleX() * 100f) + "%");
        }
        updateEditHighlights();
        if (!enabled) saveTouchLayout();
    }

    private void adjustSelectedScale(float delta) {
        View target = selectedControlGroup;
        if (target == null && !controlGroups.isEmpty()) target = controlGroups.get(0);
        if (target == null) return;
        float next = Math.max(0.5f, Math.min(1.8f, Math.round((target.getScaleX() + delta) * 10f) / 10f));
        target.setScaleX(next);
        target.setScaleY(next);
        if (editScaleLabel != null) editScaleLabel.setText(Math.round(next * 100f) + "%");
        saveTouchLayout();
    }

    private void saveTouchLayout() {
        android.content.SharedPreferences.Editor ed = getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE).edit();
        for (View g : controlGroups) {
            String id = controlGroupIds.get(g);
            if (id == null) continue;
            ed.putFloat(id + "_tx", g.getTranslationX());
            ed.putFloat(id + "_ty", g.getTranslationY());
            ed.putFloat(id + "_sc", g.getScaleX());
        }
        ed.apply();
    }

    private void loadTouchLayout() {
        android.content.SharedPreferences sp = getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE);
        for (View g : controlGroups) {
            String id = controlGroupIds.get(g);
            if (id == null) continue;
            g.setTranslationX(sp.getFloat(id + "_tx", 0f));
            g.setTranslationY(sp.getFloat(id + "_ty", 0f));
            float sc = Math.max(0.5f, Math.min(1.8f, sp.getFloat(id + "_sc", 1f)));
            g.setScaleX(sc);
            g.setScaleY(sc);
        }
    }

    private void setVirtualMouseEnabled(boolean enabled) {
        virtualMouseEnabled = enabled;
        getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE)
                .edit().putBoolean("virtual_mouse", enabled).apply();
        if (mouseToggleBtn != null && mouseToggleBtn.getBackground() instanceof GradientDrawable) {
            ((GradientDrawable) mouseToggleBtn.getBackground()).setColor(enabled ? 0xCC10B981 : 0x99121722);
        }
        if (enabled && !cursorInitialized && surfaceView != null) {
            cursorX = Math.max(0f, surfaceView.getWidth() * 0.5f);
            cursorY = Math.max(0f, surfaceView.getHeight() * 0.5f);
            cursorInitialized = surfaceView.getWidth() > 0;
            CapriJvm.inputMouseMove((int) cursorX, (int) cursorY);
        }
        if (virtualCursorView != null) {
            virtualCursorView.setVisibility(enabled ? View.VISIBLE : View.GONE);
            virtualCursorView.invalidate();
        }
        if (crosshairView != null) {
            crosshairView.setVisibility(enabled ? View.GONE : View.VISIBLE);
            crosshairView.invalidate();
        }
    }

    private void resetTouchLayout() {
        for (View g : controlGroups) {
            g.setTranslationX(0f);
            g.setTranslationY(0f);
            g.setScaleX(1f);
            g.setScaleY(1f);
        }
        getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE).edit()
                .clear()
                .putBoolean("virtual_mouse", virtualMouseEnabled)
                .apply();
        if (editScaleLabel != null) editScaleLabel.setText("100%");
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

    private void sendCursorPos(float x, float y) {
        if (surfaceView != null && surfaceView.getWidth() > 0 && surfaceView.getHeight() > 0) {
            float nx = Math.max(0f, Math.min(1f, x / surfaceView.getWidth()));
            float ny = Math.max(0f, Math.min(1f, y / surfaceView.getHeight()));
            CapriJvm.inputMouseMoveNorm(nx, ny);
        } else {
            CapriJvm.inputMouseMove((int) x, (int) y);
        }
    }

    private void setJoyKey(int lwjglKey, boolean down, int idx) {
        boolean prev = (idx == 0) ? joyW : (idx == 1) ? joyS : (idx == 2) ? joyA : joyD;
        if (prev == down) return;
        if (idx == 0) joyW = down;
        else if (idx == 1) joyS = down;
        else if (idx == 2) joyA = down;
        else joyD = down;
        CapriJvm.inputKey(lwjglKey, down);
    }

    private void toggleJoystickMode() {
        useJoystick = !useJoystick;
        if (!useJoystick) {
            setJoyKey(17, false, 0);
            setJoyKey(31, false, 1);
            setJoyKey(30, false, 2);
            setJoyKey(32, false, 3);
        }
        if (dpadView != null) dpadView.setVisibility(useJoystick ? View.GONE : View.VISIBLE);
        if (joystickView != null) joystickView.setVisibility(useJoystick ? View.VISIBLE : View.GONE);
        if (joyToggleBtn != null) joyToggleBtn.setText(useJoystick ? "PAD" : "JOY");
        getSharedPreferences(PREFS_TOUCH_LAYOUT, MODE_PRIVATE)
                .edit().putBoolean("use_joystick", useJoystick).apply();
    }

    private void fireLeftClickAt(final float x, final float y) {
        // Pure Mojo-style FIFO click: exact cursor position queued immediately
        // before press, then release 33ms (~2 frames) later.
        sendCursorPos(x, y);
        CapriJvm.inputMouseButton(0, true);
        ui.postDelayed(() -> CapriJvm.inputMouseButton(0, false), 33);
    }

    private void fireRightClickAt(final float x, final float y) {
        sendCursorPos(x, y);
        CapriJvm.inputMouseButton(1, true);
        ui.postDelayed(() -> CapriJvm.inputMouseButton(1, false), 33);
    }

    private boolean handleSurfaceTouch(MotionEvent ev) {
        if (editLayoutMode) return true;
        if (virtualMouseEnabled) {
            if (!cursorInitialized && surfaceView != null && surfaceView.getWidth() > 0) {
                cursorX = surfaceView.getWidth() * 0.5f;
                cursorY = surfaceView.getHeight() * 0.5f;
                cursorInitialized = true;
            }
            float x = ev.getX();
            float y = ev.getY();
            int maxW = surfaceView != null ? Math.max(1, surfaceView.getWidth() - 1) : 1920;
            int maxH = surfaceView != null ? Math.max(1, surfaceView.getHeight() - 1) : 1080;
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_HOVER_MOVE:
                    // Physical mouse hover moves the virtual cursor directly to
                    // the pointed button; a double-click then activates it.
                    cursorX = Math.max(0f, Math.min(maxW, x));
                    cursorY = Math.max(0f, Math.min(maxH, y));
                    cursorInitialized = true;
                    sendCursorPos(cursorX, cursorY);
                    if (virtualCursorView != null) virtualCursorView.invalidate();
                    break;
                case MotionEvent.ACTION_DOWN:
                    if (ev.isFromSource(android.view.InputDevice.SOURCE_MOUSE)) {
                        // Physical mouse: the pointer itself is the hovered
                        // button, so place the virtual cursor on the pointer.
                        cursorX = Math.max(0f, Math.min(maxW, x));
                        cursorY = Math.max(0f, Math.min(maxH, y));
                        cursorInitialized = true;
                        sendCursorPos(cursorX, cursorY);
                        if (virtualCursorView != null) virtualCursorView.invalidate();
                    }
                    touchDownX = x;
                    touchDownY = y;
                    touchLastX = x;
                    touchLastY = y;
                    touchMoved = false;
                    longPressFired = false;
                    touchDownTime = android.os.SystemClock.uptimeMillis();
                    ui.removeCallbacks(longPressRunnable);
                    ui.postDelayed(longPressRunnable, 450);
                    break;
                case MotionEvent.ACTION_MOVE: {
                    float travel = (float) Math.hypot(x - touchDownX, y - touchDownY);
                    if (!touchMoved && travel <= dp(10)) {
                        // Finger jitter during a hover/double-tap must not nudge
                        // the cursor off the button it is resting on.
                        break;
                    }
                    float dx;
                    float dy;
                    if (!touchMoved) {
                        dx = (x - touchDownX) * 1.25f;
                        dy = (y - touchDownY) * 1.25f;
                        touchMoved = true;
                        ui.removeCallbacks(longPressRunnable);
                    } else {
                        dx = (x - touchLastX) * 1.25f;
                        dy = (y - touchLastY) * 1.25f;
                    }
                    touchLastX = x;
                    touchLastY = y;
                    cursorX = Math.max(0f, Math.min(maxW, cursorX + dx));
                    cursorY = Math.max(0f, Math.min(maxH, cursorY + dy));
                    sendCursorPos(cursorX, cursorY);
                    if (virtualCursorView != null) virtualCursorView.invalidate();
                    break;
                }
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    ui.removeCallbacks(longPressRunnable);
                    long elapsed = android.os.SystemClock.uptimeMillis() - touchDownTime;
                    // Mouse mode: a single tap does NOT click. The player drags to
                    // move the cursor arrow over the target, then DOUBLE-TAPS the
                    // screen to click at wherever the cursor is resting.
                    if (ev.getActionMasked() == MotionEvent.ACTION_UP
                            && !touchMoved && !longPressFired && elapsed < 420) {
                        long now = android.os.SystemClock.uptimeMillis();
                        if (now - lastVirtualTapTime < 380) {
                            lastVirtualTapTime = 0;
                            fireLeftClickAt(cursorX, cursorY);
                        } else {
                            lastVirtualTapTime = now;
                        }
                    }
                    break;
                default:
                    break;
            }
            return true;
        }
        // In-game camera drag mode: when Minecraft has grabbed the cursor (inside a world/server),
        // dragging the screen ONLY rotates the camera and NEVER triggers left-click/mining.
        if (CapriJvm.isCursorGrabbed()) {
            float x = ev.getX();
            float y = ev.getY();
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    directDownX = x;
                    directDownY = y;
                    directLastX = x;
                    directLastY = y;
                    directMoved = false;
                    break;
                case MotionEvent.ACTION_MOVE: {
                    float dx = (x - directLastX) * 1.4f;
                    float dy = (y - directLastY) * 1.4f;
                    directLastX = x;
                    directLastY = y;
                    if (Math.hypot(x - directDownX, y - directDownY) > dp(6)) {
                        directMoved = true;
                    }
                    CapriJvm.inputMouseDelta(dx, dy);
                    break;
                }
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    break;
                default:
                    break;
            }
            return true;
        }
        // Direct touchscreen mode (Mojo InGUIEventProcessor equivalent):
        // - Single tap anywhere clicks that exact GUI element via genuine mouse event.
        // - Dragging moves with BUTTON_LEFT held so sliders, scrollbars & inventory drags work.
        int idx = ev.getActionIndex();
        final float x = ev.getX(idx);
        final float y = ev.getY(idx);
        switch (ev.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
            case MotionEvent.ACTION_POINTER_DOWN:
                directDownX = x;
                directDownY = y;
                directMoved = false;
                directMouseDown = false;
                sendCursorPos(x, y);
                break;
            case MotionEvent.ACTION_MOVE: {
                float mx = ev.getX();
                float my = ev.getY();
                sendCursorPos(mx, my);
                if (!directMouseDown && Math.hypot(mx - directDownX, my - directDownY) > dp(6)) {
                    directMoved = true;
                    directMouseDown = true;
                    CapriJvm.inputMouseButton(0, true);
                }
                break;
            }
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_POINTER_UP:
            case MotionEvent.ACTION_CANCEL:
                sendCursorPos(x, y);
                if (directMouseDown) {
                    CapriJvm.inputMouseButton(0, false);
                    directMouseDown = false;
                } else if (!directMoved && ev.getActionMasked() != MotionEvent.ACTION_CANCEL) {
                    fireLeftClickAt(x, y);
                }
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
