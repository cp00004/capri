package com.capri.app;

import android.app.ActivityManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.io.File;
import java.util.List;

// Downloads the APK in a foreground service so the transfer keeps running when
// the user leaves Capri or turns the screen off, and so two taps can never
// download the same file at once.
public class UpdateDownloadService extends Service {
	static final String EXTRA_APK = "apk";
	static final String EXTRA_VERSION = "version";
	static final String EXTRA_SHA = "sha";
	static final String EXTRA_SIZE = "size";

	private static final Object LOCK = new Object();
	private static volatile boolean running = false;
	private static volatile String currentVersion = "";
	private static volatile long lastDone = 0;
	private static volatile long lastTotal = 0;
	private static volatile boolean lastKnown = false;

	static void start(Context context, String apk, String version, String sha, long size) {
		Intent intent = new Intent(context, UpdateDownloadService.class)
				.putExtra(EXTRA_APK, apk)
				.putExtra(EXTRA_VERSION, version == null ? "" : version)
				.putExtra(EXTRA_SHA, sha == null ? "" : sha)
				.putExtra(EXTRA_SIZE, size);
		ContextCompat.startForegroundService(context, intent);
	}

	static boolean isRunning() {
		return running;
	}

	@Override
	public IBinder onBind(Intent intent) {
		return null;
	}

	@Override
	public int onStartCommand(Intent intent, int flags, int startId) {
		if (intent == null) {
			stopSelf(startId);
			return START_NOT_STICKY;
		}
		final String apk = intent.getStringExtra(EXTRA_APK);
		final String version = intent.getStringExtra(EXTRA_VERSION) == null ? "" : intent.getStringExtra(EXTRA_VERSION);
		final String sha = intent.getStringExtra(EXTRA_SHA) == null ? "" : intent.getStringExtra(EXTRA_SHA);
		final long size = intent.getLongExtra(EXTRA_SIZE, 0);
		if (apk == null || !apk.startsWith("https://")) {
			stopSelf(startId);
			return START_NOT_STICKY;
		}

		synchronized (LOCK) {
			if (running) {
				// A second tap while the first download is running just keeps the
				// foreground notification alive; it never starts a second transfer.
				ensureForeground(progressNotification(currentVersion, lastDone, lastTotal, lastKnown));
				return START_NOT_STICKY;
			}
			running = true;
			currentVersion = version;
			lastDone = 0;
			lastTotal = size > 0 ? size : 0;
			lastKnown = size > 0;
		}
		UpdateChecker.ensureChannel(this);
		if (!ensureForeground(progressNotification(version, 0, lastTotal, lastKnown))) {
			running = false;
			stopSelf(startId);
			return START_NOT_STICKY;
		}

		Thread worker = new Thread(() -> {
			boolean ok = false;
			try {
				ok = UpdateChecker.downloadAndInstall(getApplicationContext(), apk, sha, size,
						(done, total, known) -> postProgress(version, done, total, known));
			} catch (Exception err) {
				ok = false;
			} finally {
				deliver(apk, version, sha, size, ok);
			}
		}, "capri-update-download");
		worker.start();
		return START_NOT_STICKY;
	}

	private boolean ensureForeground(Notification notification) {
		try {
			if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
				startForeground(UpdateChecker.NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
			} else {
				startForeground(UpdateChecker.NOTIFICATION_ID, notification);
			}
			return true;
		} catch (Exception err) {
			return false;
		}
	}

	private Notification progressNotification(String version, long done, long total, boolean known) {
		int pct = known && total > 0 ? (int) Math.min(100, done * 100 / total) : 0;
		String text = known && total > 0
				? pct + "%  ·  " + mb(done) + " / " + mb(total)
				: mb(done) + " downloaded";
		Intent open = new Intent(this, MainActivity.class)
				.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
		PendingIntent tap = PendingIntent.getActivity(this, 0, open,
				PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
		NotificationCompat.Builder b = new NotificationCompat.Builder(this, UpdateChecker.CHANNEL)
				.setSmallIcon(R.mipmap.ic_launcher)
				.setContentTitle(("Downloading Capri " + version).trim())
				.setContentText(text)
				.setContentIntent(tap)
				.setOnlyAlertOnce(true)
				.setOngoing(true)
				.setSilent(true)
				.setPriority(NotificationCompat.PRIORITY_LOW);
		if (known && total > 0) b.setProgress(100, pct, false);
		else b.setProgress(0, 0, true);
		return b.build();
	}

	private static String mb(long bytes) {
		return String.format(java.util.Locale.US, "%.1f MB", bytes / 1048576.0);
	}

	private void postProgress(String version, long done, long total, boolean known) {
		lastDone = done;
		lastTotal = total;
		lastKnown = known;
		try {
			NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
			if (nm != null) nm.notify(UpdateChecker.NOTIFICATION_ID, progressNotification(version, done, total, known));
		} catch (Exception err) {
			/* notifications blocked */
		}
	}

	private boolean uiVisible() {
		try {
			ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
			if (am == null) return false;
			List<ActivityManager.RunningAppProcessInfo> list = am.getRunningAppProcesses();
			if (list == null) return false;
			for (ActivityManager.RunningAppProcessInfo p : list) {
				if (p.pid == android.os.Process.myPid()) {
					return p.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE;
				}
			}
		} catch (Exception err) {
			/* fall through to the ready notification */
		}
		return false;
	}

	private void deliver(String apk, String version, String sha, long size, boolean ok) {
		try { stopForeground(STOP_FOREGROUND_REMOVE); } catch (Exception err) { /* already gone */ }
		synchronized (LOCK) {
			running = false;
		}
		if (!ok) {
			UpdateChecker.notifyFailed(this, version.isEmpty() ? "the new build" : version);
			stopSelf();
			return;
		}
		boolean opened = false;
		if (uiVisible()) {
			try {
				File out = UpdateChecker.cacheFile(this);
				UpdateChecker.openInstaller(this, out);
				opened = true;
			} catch (Exception err) {
				opened = false;
			}
		}
		if (opened) {
			try {
				NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
				if (nm != null) nm.cancel(UpdateChecker.NOTIFICATION_ID);
			} catch (Exception err) { /* noop */ }
		} else {
			// Background activity starts are blocked on modern Android, so the
			// finished download sticks around as one tap on the notification.
			UpdateChecker.notifyReady(this, version, apk, sha, size);
		}
		stopSelf();
	}
}
