package com.capri.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;

import java.io.File;
import java.util.List;

// Open-source Java Edition engine for Android. Capri downloads PojavLauncher
// itself (no Play Store) and launches it; PojavLauncher provides the JVM,
// LWJGL runtime, offline accounts, versions and assets.
final class PojavManager {
	// The official release APK is published as net.kdt.pojavlaunch.debug (the
	// "gladiolus" build), so both the base id and any .suffix variant must be
	// accepted or a finished 154 MB download gets thrown away as "invalid".
	static final String PACKAGE = "net.kdt.pojavlaunch";
	private static final String PACKAGE_PREFIX = PACKAGE + ".";
	static final String APK_URL = "https://github.com/PojavLauncherTeam/PojavLauncher/releases/latest/download/PojavLauncher.apk";
	private static final int NOTIFICATION_ID = UpdateChecker.NOTIFICATION_ID + 2;

	private PojavManager() {}

	interface Progress {
		void onProgress(long done, long total, boolean known);
	}

	static boolean isPojavPackage(String name) {
		return name != null && (name.equals(PACKAGE) || name.startsWith(PACKAGE_PREFIX));
	}

	// Finds whichever PojavLauncher id is actually installed (release or debug).
	static String installedPackage(Context context) {
		PackageManager pm = context.getPackageManager();
		String[] known = { PACKAGE, PACKAGE + ".debug" };
		for (String pkg : known) {
			try {
				if (pm.getLaunchIntentForPackage(pkg) != null) return pkg;
			} catch (Exception err) {
				/* keep looking */
			}
		}
		try {
			Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
			List<ResolveInfo> list = pm.queryIntentActivities(launcher, 0);
			if (list != null) {
				for (ResolveInfo info : list) {
					if (info.activityInfo != null && isPojavPackage(info.activityInfo.packageName)) {
						return info.activityInfo.packageName;
					}
				}
			}
		} catch (Exception err) {
			/* fall through */
		}
		return null;
	}

	static File cacheFile(Context context) {
		return new File(context.getCacheDir(), "pojav-launcher.apk");
	}

	static boolean isInstalled(Context context) {
		return installedPackage(context) != null;
	}

	static void launch(Context context) {
		try {
			String pkg = installedPackage(context);
			if (pkg == null) return;
			Intent intent = context.getPackageManager().getLaunchIntentForPackage(pkg);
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
			if (info == null || !isPojavPackage(info.packageName)) return false;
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
		for (int attempt = 0; attempt < 2; attempt++) {
			boolean ok = FastDownload.download(APK_URL, out, "pojav", 0,
					(done, total, known) -> { if (progress != null) progress.onProgress(done, total, known); });
			if (!ok) return false;
			if (isReady(context, out)) return true;
			// The file arrived complete but is not a PojavLauncher package.
			// Throw it away and try one fresh copy instead of looping.
			FastDownload.reset(out);
		}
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
