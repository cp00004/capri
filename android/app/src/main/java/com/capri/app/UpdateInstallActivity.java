package com.capri.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

// Invisible tap target behind the update notification: fetches the APK while
// the user stays wherever they are, then opens the system installer.
public class UpdateInstallActivity extends Activity {
	private boolean waitingForPermission = false;
	private boolean started = false;
	private boolean firstResume = true;
	private String apk;
	private String version;
	private String sha;
	private long size;

	@Override
	protected void onCreate(Bundle saved) {
		super.onCreate(saved);
		Intent intent = getIntent();
		apk = intent.getStringExtra("apk");
		version = intent.getStringExtra("version") == null ? "" : intent.getStringExtra("version");
		sha = intent.getStringExtra("sha") == null ? "" : intent.getStringExtra("sha");
		size = intent.getLongExtra("size", 0);
		if (apk == null || !apk.startsWith("https://")) {
			finish();
			return;
		}
		continueInstall();
	}

	private void continueInstall() {
		if (started || isFinishing()) return;
		if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
			if (!waitingForPermission) {
				waitingForPermission = true;
				try {
					startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
							Uri.parse("package:" + getPackageName()))
							.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
				} catch (Exception err) {
					Toast.makeText(this, "Open Android Settings and allow Capri to install apps.", Toast.LENGTH_LONG).show();
				}
			}
			return;
		}
		waitingForPermission = false;
		started = true;

		final android.content.Context app = getApplicationContext();
		if (UpdateDownloadService.isRunning()) {
			finish();
			return;
		}
		// A finished download from an earlier attempt installs instantly.
		if (UpdateChecker.installCached(app, apk, sha, size)) {
			finish();
			return;
		}
		UpdateDownloadService.start(app, apk, version, sha, size);
		finish();
	}

	@Override
	protected void onResume() {
		super.onResume();
		if (firstResume) {
			firstResume = false;
			return;
		}
		if (!waitingForPermission) return;
		if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && getPackageManager().canRequestPackageInstalls()) {
			continueInstall();
		} else {
			waitingForPermission = false;
			Toast.makeText(this, "Allow Capri to install apps to continue the update.", Toast.LENGTH_LONG).show();
			finish();
		}
	}
}
