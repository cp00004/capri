package com.capri.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

// Version feed on Pages. A newer build becomes a heads-up notification whose
// tap downloads the APK, proves the file is the one we published, and opens the
// system installer - the app never has to be launched.
final class UpdateChecker {
	static final String VERSION_URL = "https://raw.githubusercontent.com/cp00004/cp00004.github.io/main/capri/version.json";
	static final String VERSION_API_URL = "https://api.github.com/repos/cp00004/capri/contents/version.json";
	static final String CHANNEL = "capri_updates";
	static final int NOTIFICATION_ID = 4712;
	private static final String PREFS = "capri-updates";
	private static final String TAG = "CapriUpdate";

	private UpdateChecker() {}

	static void check(Context context) {
		try {
			JSONObject feed = readFeed();
			if (feed == null) return;
			String version = feed.optString("version", "").trim();
			String apk = feed.optString("apk", "").trim();
			String sha = feed.optString("apkSha256", "").trim();
			long size = feed.optLong("apkSize", 0);
			if (version.isEmpty() || !apk.startsWith("https://")) return;
			if (cmp(version, versionName(context)) <= 0) return;
			SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
			// Always notify - don't skip if already notified.
			notifyUpdate(context, version, apk, sha, size);
			prefs.edit().putString("notified", version).apply();
		} catch (Exception err) {
			/* offline or bad feed: the next alarm tries again */
		}
	}

	// Both global feeds must agree on the announced version and APK hash. A
	// half-propagated feed used to advertise a new build while the release still
	// served the old APK, so the byte-for-byte check always failed.
	private static JSONObject readFeed() {
		String api = fetch(VERSION_API_URL + "?t=" + System.currentTimeMillis(), 8_000, "application/vnd.github.raw+json");
		String raw = fetch(VERSION_URL + "?t=" + System.currentTimeMillis(), 8_000, "application/json");
		JSONObject a = parseFeed(api);
		JSONObject b = parseFeed(raw);
		if (a == null) return b;
		if (b == null) return a;
		String av = a.optString("version", "").trim();
		String bv = b.optString("version", "").trim();
		if (!av.equals(bv)) {
			Log.w(TAG, "update feeds disagree (" + av + " vs " + bv + "), waiting for both to converge");
			return null;
		}
		String ash = a.optString("apkSha256", "").trim();
		String bsh = b.optString("apkSha256", "").trim();
		if (!ash.isEmpty() && !bsh.isEmpty() && !ash.equalsIgnoreCase(bsh)) {
			Log.w(TAG, "update feeds disagree on apkSha256, waiting for both to converge");
			return null;
		}
		return b;
	}

	private static JSONObject parseFeed(String json) {
		if (json == null || !json.trim().startsWith("{")) return null;
		try {
			JSONObject o = new JSONObject(json);
			return o.optString("version", "").trim().isEmpty() ? null : o;
		} catch (Exception err) {
			return null;
		}
	}

	static void notifyUpdate(Context context, String version, String apk, String sha, long size) {
		ensureChannel(context);
		Intent open = new Intent(context, UpdateInstallActivity.class)
				.putExtra("version", version)
				.putExtra("apk", apk)
				.putExtra("sha", sha == null ? "" : sha)
				.putExtra("size", size)
				.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
		PendingIntent tap = PendingIntent.getActivity(context, NOTIFICATION_ID, open,
				PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
		NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL)
				.setSmallIcon(R.mipmap.ic_launcher)
				.setContentTitle("Capri " + version + " is ready")
				.setContentText("Tap to install the update.")
				.setStyle(new NotificationCompat.BigTextStyle().bigText(
						"Capri " + version + " is ready. Tap once and the app installs it - you do not need to open the app."))
				.setPriority(NotificationCompat.PRIORITY_HIGH)
				.setAutoCancel(false)
				.setOngoing(false)
				.setContentIntent(tap);
		try {
			NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, builder.build());
		} catch (Exception err) {
			/* notifications blocked */
		}
	}

	interface Progress {
		void onProgress(long done, long total, boolean known);
		default void onStatus(String status) {}
	}

	static File cacheFile(Context context) {
		return new File(context.getCacheDir(), "capri-update.apk");
	}

	private static String[] resolveMeta(String apkUrl, String sha, long size) {
		String hash = sha == null ? "" : sha.trim();
		long want = size;
		if (hash.isEmpty() || want <= 0) {
			String[] meta = feedMeta(apkUrl);
			if (meta != null) {
				if (hash.isEmpty()) hash = meta[0];
				if (want <= 0) {
					try { want = Long.parseLong(meta[1]); } catch (Exception err) { /* size unknown */ }
				}
			}
		}
		return new String[] { hash, String.valueOf(want) };
	}

	// Already on disk and still the published build? Opening it is instant, so a
	// cancelled installer or a second tap never re-downloads the whole APK.
  	static boolean installCached(Context context, String apkUrl, String sha, long size) {
  		try {
  			String[] meta = resolveMeta(apkUrl, sha, size);
  			if (meta == null) return false;
  			long want = Long.parseLong(meta[1]);
			File out = cacheFile(context);
			if (!isReady(context, out, meta[0], want)) return false;
			openInstaller(context, out);
			return true;
		} catch (Exception err) {
			return false;
		}
	}

	private static boolean isReady(Context context, File file, String hash, long want) {
		try {
			if (!file.exists() || file.length() < 2_000_000) return false;
			if (hash.isEmpty() && want <= 0) return false;
			if (want > 0 && file.length() != want) return false;
			if (!hash.isEmpty() && !sha256(file).equalsIgnoreCase(hash)) return false;
			return parsesAsCapri(context, file);
		} catch (Exception err) {
			return false;
		}
	}

	// Downloads the release APK, proves the file is intact and the one we
	// published. Resumes a partial file instead of restarting from zero, and
	// reuses a finished download when the user cancelled the installer. The
	// caller opens the installer once this returns true.
	static boolean downloadAndInstall(Context context, String apkUrl, String sha, long size, Progress progress) {
		File out = cacheFile(context);
  		String[] meta = resolveMeta(apkUrl, sha, size);
  		if (meta == null) return false;
  		String hash = meta[0];
		long want;
		try { want = Long.parseLong(meta[1]); } catch (Exception err) { want = 0; }

		if (isReady(context, out, hash, want)) {
			if (progress != null) progress.onProgress(want > 0 ? want : out.length(), want > 0 ? want : out.length(), true);
			return true;
		}
		String tag = hash.isEmpty() ? (apkUrl + "|" + want) : hash;
		final Progress listener = progress;
		final java.util.concurrent.atomic.AtomicLong highest = new java.util.concurrent.atomic.AtomicLong();
		for (int attempt = 0; attempt < 2; attempt++) {
			if (listener != null) listener.onStatus(attempt == 0 ? "Downloading Capri update" : "Retrying update check");
			FastDownload.Progress cb = listener == null ? null : (done, total, known) -> {
				if (!known || total <= 0) { listener.onProgress(done, total, known); return; }
				long cap = Math.max(0, total - 1);
				long visible = Math.max(highest.get(), Math.min(done, cap));
				highest.accumulateAndGet(visible, Math::max);
				listener.onProgress(visible, total, true);
			};
			boolean ok = FastDownload.download(apkUrl, out, tag, want, cb);
			if (!ok) return false;
			if (listener != null) listener.onStatus("Verifying Capri update");
			boolean good = false;
			try {
				good = out.length() >= 2_000_000
						&& (want <= 0 || out.length() == want)
						&& (hash.isEmpty() || sha256(out).equalsIgnoreCase(hash))
						&& parsesAsCapri(context, out);
			} catch (Exception err) {
				good = false;
			}
			if (good) {
				if (listener != null) listener.onProgress(want > 0 ? want : out.length(), want > 0 ? want : out.length(), true);
				return true;
			}
			// Complete but wrong bytes: discard both file and parts and fetch once more.
			FastDownload.reset(out);
		}
		return false;
	}

	static void notifyReady(Context context, String version, String apk, String sha, long size) {
		ensureChannel(context);
		Intent open = new Intent(context, UpdateInstallActivity.class)
				.putExtra("version", version == null ? "" : version)
				.putExtra("apk", apk)
				.putExtra("sha", sha == null ? "" : sha)
				.putExtra("size", size)
				.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
		PendingIntent tap = PendingIntent.getActivity(context, NOTIFICATION_ID, open,
				PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
		NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL)
				.setSmallIcon(R.mipmap.ic_launcher)
				.setContentTitle("Capri " + version + " is downloaded")
				.setContentText("Tap to install the update.")
				.setAutoCancel(true)
				.setPriority(NotificationCompat.PRIORITY_HIGH)
				.setContentIntent(tap);
		try {
			NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, builder.build());
		} catch (Exception err) {
			/* notifications blocked */
		}
	}

	// The SHA-256 and size published next to the download link, or null.
	private static String[] feedMeta(String apkUrl) {
		try {
			String json = fetch(VERSION_URL + "?t=" + System.currentTimeMillis(), 8_000);
			if (json == null) return null;
			JSONObject feed = new JSONObject(json);
			if (!apkUrl.equals(feed.optString("apk", "").trim())) return null;
			return new String[] { feed.optString("apkSha256", "").trim(), String.valueOf(feed.optLong("apkSize", 0)) };
		} catch (Exception err) {
			return null;
		}
	}

	private static String sha256(File file) throws Exception {
		MessageDigest md = MessageDigest.getInstance("SHA-256");
		try (InputStream in = new FileInputStream(file)) {
			byte[] buf = new byte[65_536];
			int n;
			while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
		}
		StringBuilder out = new StringBuilder();
		for (byte b : md.digest()) out.append(String.format("%02x", b));
		return out.toString();
	}

	// Android itself parses the manifest here. A null result means the package
	// is broken. An equal versionCode is allowed so a repair install can replace
	// a build whose bundled web client is stale.
	private static boolean parsesAsCapri(Context context, File file) {
		try {
			PackageInfo next = context.getPackageManager().getPackageArchiveInfo(file.getAbsolutePath(), 0);
			if (next == null) return false;
			if (!context.getPackageName().equals(next.packageName)) return false;
			PackageInfo now = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
			return next.versionCode >= now.versionCode;
		} catch (Exception err) {
			return false;
		}
	}

	static void openInstaller(Context context, File file) {
		Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
		Intent install = new Intent(Intent.ACTION_VIEW)
				.setDataAndType(uri, "application/vnd.android.package-archive")
				.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
		context.startActivity(install);
	}

	static void notifyFailed(Context context, String version) {
		// Let the next alarm try again instead of staying silent for this build.
		context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove("notified").apply();
		ensureChannel(context);
		Intent open = new Intent(context, MainActivity.class)
				.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
		PendingIntent tap = PendingIntent.getActivity(context, NOTIFICATION_ID + 1, open,
				PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
		NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL)
				.setSmallIcon(R.mipmap.ic_launcher)
				.setContentTitle("Capri update failed")
				.setContentText("Could not download " + version + ". It will retry automatically.")
				.setPriority(NotificationCompat.PRIORITY_DEFAULT)
				.setAutoCancel(true)
				.setContentIntent(tap);
		try {
			NotificationManagerCompat.from(context).notify(NOTIFICATION_ID + 1, builder.build());
		} catch (Exception err) {
			/* notifications blocked */
		}
	}

	static void ensureChannel(Context context) {
		if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
		NotificationManager nm = context.getSystemService(NotificationManager.class);
		if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
		NotificationChannel channel = new NotificationChannel(CHANNEL, "Capri updates", NotificationManager.IMPORTANCE_HIGH);
		channel.setDescription("New Capri builds, ready to install");
		nm.createNotificationChannel(channel);
	}

	static String versionName(Context context) {
		try {
			PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
			return info.versionName == null ? "" : info.versionName;
		} catch (Exception err) {
			return "";
		}
	}

	static int cmp(String a, String b) {
		String[] x = String.valueOf(a).split("\\.");
		String[] y = String.valueOf(b).split("\\.");
		int len = Math.max(x.length, y.length);
		for (int i = 0; i < len; i++) {
			int p = i < x.length ? safeInt(x[i]) : 0;
			int q = i < y.length ? safeInt(y[i]) : 0;
			if (p != q) return p > q ? 1 : -1;
		}
		return 0;
	}

	private static int safeInt(String s) {
		try {
			return Integer.parseInt(s.replaceAll("[^0-9].*$", ""));
		} catch (Exception err) {
			return 0;
		}
	}

	private static String fetch(String link, int timeout) {
		return fetch(link, timeout, "application/json");
	}

	private static String fetch(String link, int timeout, String accept) {
		HttpURLConnection conn = null;
		try {
			conn = (HttpURLConnection) new URL(link).openConnection();
			conn.setConnectTimeout(timeout);
			conn.setReadTimeout(timeout);
			conn.setUseCaches(false);
			conn.setInstanceFollowRedirects(true);
			conn.setRequestProperty("User-Agent", "Capri-Android");
			conn.setRequestProperty("Accept", accept);
			conn.setRequestProperty("Cache-Control", "no-cache, no-store");
			conn.setRequestProperty("Pragma", "no-cache");
			if (conn.getResponseCode() != 200) return null;
			StringBuilder out = new StringBuilder();
			try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"))) {
				String line;
				while ((line = reader.readLine()) != null) out.append(line).append('\n');
			}
			return out.toString();
		} catch (Exception err) {
			return null;
		} finally {
			if (conn != null) conn.disconnect();
		}
	}
}
