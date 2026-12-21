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
import android.widget.TextView;
import android.graphics.Color;
import android.view.Gravity;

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
    private volatile boolean surfaceReady = false;
    private volatile boolean launchStarted = false;
    private final Handler ui = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        surfaceView = new SurfaceView(this);
        surfaceView.getHolder().addCallback(this);
        root.addView(surfaceView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        statusView = new TextView(this);
        statusView.setTextColor(Color.WHITE);
        statusView.setTextSize(14f);
        statusView.setPadding(32, 32, 32, 32);
        statusView.setGravity(Gravity.TOP | Gravity.START);
        statusView.setText("Starting Capri engine...");
        root.addView(statusView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.TOP));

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
            CapriEngine.ensureRuntime(getApplicationContext(), (stage, done, total, known) -> {
                if (stage != null && stage.startsWith("download")) postStatus("Downloading Java runtime... " + (done / (1024 * 1024)) + " MB");
                else postStatus("Preparing Java runtime...");
            });
            // Ensure engine bridge/patch jars exist on disk for the JVM classpath.
            CapriEngine.ensureEngineJars(getApplicationContext());

            if (!CapriCraft.isInstalled(getApplicationContext(), version)) {
                postStatus("Installing Minecraft " + version + "...");
                CapriCraft.install(getApplicationContext(), version, true);
            }

            postStatus("Building launch...");
            JSONObject spec = CapriCraft.launchSpec(getApplicationContext(), version, username, server);
            File tmp = new File(new File(getFilesDir(), "engine/minecraft"), "tmp");
            if (!tmp.exists()) tmp.mkdirs();
            String mainClass = spec.optString("mainClass", "net.minecraft.client.main.Main");

            java.util.ArrayList<String> jvm = new java.util.ArrayList<>();
            org.json.JSONArray jvmArr = spec.optJSONArray("jvm");
            if (jvmArr != null) for (int i = 0; i < jvmArr.length(); i++) jvm.add(jvmArr.optString(i));

            // Classpath is passed as -Djava.class.path by native launcher; keep -cp too.
            // Ensure java.library.path points at app native libs (contains libcaprijvm/liblwjgl/libglshim).
            String nativeDir = getApplicationInfo().nativeLibraryDir;
            // Make sure both the app native libs (libcaprijvm/liblwjgl/libglshim)
            // and the version-specific natives dir are searchable.
            boolean hasLibPath = false;
            for (int i = 0; i < jvm.size(); i++) {
                String a = jvm.get(i);
                if (a.startsWith("-Djava.library.path=")) {
                    String v = a.substring("-Djava.library.path=".length());
                    if (!v.contains(nativeDir)) jvm.set(i, "-Djava.library.path=" + nativeDir + File.pathSeparator + v);
                    hasLibPath = true;
                    break;
                }
            }
            if (!hasLibPath) jvm.add(0, "-Djava.library.path=" + nativeDir);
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

            // Ensure engine jar is on classpath (CapriInput bridge).
            File engineJar = new File(CapriEngine.engineDir(getApplicationContext()), "capri-probe.jar");
            String cp = null;
            for (int i = 0; i < jvm.size() - 1; i++) {
                if ("-cp".equals(jvm.get(i)) || "-classpath".equals(jvm.get(i))) { cp = jvm.get(i + 1); break; }
            }
            if (cp != null && engineJar.isFile() && !cp.contains(engineJar.getAbsolutePath())) {
                for (int i = 0; i < jvm.size() - 1; i++) {
                    if ("-cp".equals(jvm.get(i)) || "-classpath".equals(jvm.get(i))) {
                        jvm.set(i + 1, engineJar.getAbsolutePath() + File.pathSeparator + jvm.get(i + 1));
                        cp = jvm.get(i + 1); break;
                    }
                }
            }
            File patchJar = new File(CapriEngine.engineDir(getApplicationContext()), "capri-lwjgl-android.jar");
            if (cp != null && patchJar.isFile() && !cp.contains(patchJar.getAbsolutePath())) {
                for (int i = 0; i < jvm.size() - 1; i++) {
                    if ("-cp".equals(jvm.get(i)) || "-classpath".equals(jvm.get(i))) {
                        jvm.set(i + 1, patchJar.getAbsolutePath() + File.pathSeparator + jvm.get(i + 1));
                        cp = jvm.get(i + 1); break;
                    }
                }
            }
            boolean hasJavaCp = false;
            for (int i = 0; i < jvm.size(); i++) {
                if (jvm.get(i).startsWith("-Djava.class.path=")) { jvm.set(i, "-Djava.class.path=" + cp); hasJavaCp = true; break; }
            }
            if (!hasJavaCp && cp != null) jvm.add(0, "-Djava.class.path=" + cp);

            java.util.ArrayList<String> gameArgs = new java.util.ArrayList<>();
            org.json.JSONArray gArr = spec.optJSONArray("game");
            if (gArr != null) for (int i = 0; i < gArr.length(); i++) gameArgs.add(gArr.optString(i));

            // Provide width/height if version expects it through window size args.
            // (Minecraft 1.8.9 reads display size from LWJGL; our AndroidDisplay uses windowWidth/windowHeight.)

            postStatus("Launching Minecraft " + version + "...");
            ui.post(() -> statusView.setVisibility(View.GONE));

            File runtimeDir = new File(CapriEngine.engineDir(getApplicationContext()), "jre-21");
            File workDir = new File(CapriEngine.engineDir(getApplicationContext()), "work");
            if (!workDir.exists()) workDir.mkdirs();

            String[] jvmArgsArr = jvm.toArray(new String[0]);
            String[] gameArgsArr = gameArgs.toArray(new String[0]);
            Log.i(TAG, "launch main=" + mainClass + " jvmArgs=" + jvmArgsArr.length + " gameArgs=" + gameArgsArr.length);
            int rc = CapriJvm.launch(runtimeDir.getAbsolutePath(), workDir.getAbsolutePath(), mainClass, jvmArgsArr, gameArgsArr);
            Log.i(TAG, "JVM exited rc=" + rc);
            File jvmLog = new File(workDir, "jvm.log");
            if (rc != 0) {
                String detail = "JVM log: " + jvmLog.getAbsolutePath();
                CapriCraft.gameFinished(rc, detail);
                postStatus("Minecraft exited (" + rc + "). Log: " + jvmLog.getAbsolutePath());
            } else {
                CapriCraft.gameFinished(0, "");
                postStatus("Minecraft closed.");
            }
        } catch (Throwable err) {
            Log.e(TAG, "launch failed", err);
            String msg = err.getMessage() == null ? String.valueOf(err) : err.getMessage();
            postStatus("Launch failed: " + msg);
        }
    }

    private void postStatus(final String msg) {
        Log.i(TAG, msg);
        ui.post(() -> {
            statusView.setVisibility(View.VISIBLE);
            statusView.setText(msg);
        });
    }

    private String strExtra(String key, String def) {
        String v = getIntent() == null ? null : getIntent().getStringExtra(key);
        return (v == null || v.trim().isEmpty()) ? def : v.trim();
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        // Minimal forwarding: tap maps to left click, drag moves mouse.
        int x = (int) ev.getX();
        int y = (int) ev.getY();
        switch (ev.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
            case MotionEvent.ACTION_MOVE:
                CapriJvm.inputMouseMove(x, y);
                if (ev.getActionMasked() == MotionEvent.ACTION_DOWN) CapriJvm.inputMouseButton(0, true);
                break;
            case MotionEvent.ACTION_UP:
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
