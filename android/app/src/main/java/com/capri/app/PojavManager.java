package com.capri.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

// Open-source Java Edition engine for Android. Capri downloads PojavLauncher
// itself (no Play Store) and launches it; PojavLauncher provides the JVM,
// LWJGL runtime, offline accounts, versions and assets.
final class PojavManager {
	static final String PACKAGE = "net.kdt.pojavlaunch";
	static final String APK_URL = "https://github.com/PojavLauncherTeam/PojavLauncher/releases/latest/download/PojavLauncher.apk";
	private static final int NOTIFICATION_ID = UpdateChecker.NOTIFICATION_ID + 2;

	private PojavManager() {}

	interface Progress {
		void onProgress(long done, long total, boolean known);
	}

	static File cacheFile(Context context) {
		return new File(context.getCacheDir(), "pojav-launcher.apk");
	}

	static boolean isInstalled(Context context) {
		try {
			return context.getPackageManager().getLaunchIntentForPackage(PACKAGE) != null;
		} catch (Exception err) {
			return false;
		}
	}

	static void launch(Context context) {
		try {
			Intent intent = context.getPackageManager().getLaunchIntentForPackage(PACKAGE);
			if (intent == null) return;
			intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
			context.startActivity(intent);
		} catch (Exception err) {
			/* installer / launcher unavailable */
		}
	}

	static boolean isReady(Context context, File file) {
		try {
			if (!file.exists() || file.length() < 5_000_000) return false;
			PackageInfo info = context.getPackageManager().getPackageArchiveInfo(file.getAbsolutePath(), 0);
			if (info == null || !PACKAGE.equals(info.packageName)) return false;
			return info.versionCode > 0;
		} catch (Exception err) {
			return false;
		}
	}

	static boolean download(Context context, Progress progress) {
		File out = cacheFile(context);
		if (isReady(context, out)) {
			long len = out.length();
			if (progress != null) progress.onProgress(len, len, true);
			return true;
		}
		for (int attempt = 0; attempt < 4; attempt++) {
			HttpURLConnection conn = null;
			boolean badFile = false;
			try {
				long have = out.exists() ? out.length() : 0;
				String url = APK_URL + (attempt == 0 ? "" : "?t=" + System.currentTimeMillis());
				conn = (HttpURLConnection) new URL(url).openConnection();
				conn.setConnectTimeout(20_000);
				conn.setReadTimeout(120_000);
				conn.setInstanceFollowRedirects(true);
				conn.setRequestProperty("User-Agent", "Capri-Android");
				conn.setRequestProperty("Accept-Encoding", "identity");
				if (have > 0) conn.setRequestProperty("Range", "bytes=" + have + "-");
				int code = conn.getResponseCode();
				boolean resumed = code == 206 && have > 0;
				if (code != 200 && !resumed) throw new Exception("status " + code);
				if (!resumed) have = 0;
				long declared = 0;
				try { declared = Long.parseLong(String.valueOf(conn.getHeaderField("Content-Length"))); } catch (Exception err) { /* streamed */ }
				long target = declared > 0 ? have + declared : 0;
				long total = have;
				long lastNotify = 0;
				try (InputStream in = new BufferedInputStream(conn.getInputStream(), 131_072);
						FileOutputStream os = new FileOutputStream(out, resumed)) {
					byte[] buf = new byte[131_072];
					int n;
					while ((n = in.read(buf)) > 0) {
						os.write(buf, 0, n);
						total += n;
						if (progress != null && System.currentTimeMillis() - lastNotify > 400) {
							lastNotify = System.currentTimeMillis();
							progress.onProgress(total, target, target > 0);
						}
					}
				}
				if (declared > 0 && total != have + declared) throw new Exception("truncated " + total + "/" + (have + declared));
				if (progress != null) progress.onProgress(total, target > 0 ? target : total, true);
				if (!isReady(context, out)) {
					badFile = true;
					throw new Exception("package does not parse");
				}
				return true;
			} catch (Exception err) {
				// Keep a good partial for the next Range attempt; only throw away
				// a complete file that failed the package check.
				if (badFile && out.exists()) out.delete();
			} finally {
				if (conn != null) conn.disconnect();
			}
		}
		if (out.exists()) out.delete();
		return false;
	}

	static void openInstaller(Context context, File file) {
		Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
		Intent install = new Intent(Intent.ACTION_VIEW)
				.setDataAndType(uri, "application/vnd.android.package-archive")
				.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
		context.startActivity(install);
	}

	static void notifyReady(Context context) {
		UpdateChecker.ensureChannel(context);
		Intent open = new Intent(context, PojavInstallActivity.class)
				.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
		android.app.PendingIntent tap = android.app.PendingIntent.getActivity(context, NOTIFICATION_ID, open,
				android.app.PendingIntent.FLAG_IMMUTABLE | android.app.PendingIntent.FLAG_UPDATE_CURRENT);
		NotificationCompat.Builder b = new NotificationCompat.Builder(context, UpdateChecker.CHANNEL)
				.setSmallIcon(R.mipmap.ic_launcher)
				.setContentTitle("PojavLauncher is downloaded")
				.setContentText("Tap to install the Minecraft Java engine.")
				.setAutoCancel(true)
				.setPriority(NotificationCompat.PRIORITY_HIGH)
				.setContentIntent(tap);
		try {
			NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, b.build());
		} catch (Exception err) {
			/* notifications blocked */
		}
	}

	static void notifyFailed(Context context) {
		UpdateChecker.ensureChannel(context);
		Intent open = new Intent(context, MainActivity.class)
				.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
		android.app.PendingIntent tap = android.app.PendingIntent.getActivity(context, NOTIFICATION_ID + 1, open,
				android.app.PendingIntent.FLAG_IMMUTABLE | android.app.PendingIntent.FLAG_UPDATE_CURRENT);
		NotificationCompat.Builder b = new NotificationCompat.Builder(context, UpdateChecker.CHANNEL)
				.setSmallIcon(R.mipmap.ic_launcher)
				.setContentTitle("PojavLauncher download failed")
				.setContentText("Tap PLAY in Capri Craft to try again.")
				.setAutoCancel(true)
				.setContentIntent(tap);
		try {
			NotificationManagerCompat.from(context).notify(NOTIFICATION_ID + 1, b.build());
		} catch (Exception err) {
			/* notifications blocked */
		}
	}
}
