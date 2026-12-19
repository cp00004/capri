package com.capri.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

import java.io.File;

// Visible tap target that hands the downloaded PojavLauncher APK to Android's
// package installer (background activity starts are blocked on modern Android).
public class PojavInstallActivity extends Activity {
	@Override
	protected void onCreate(Bundle saved) {
		super.onCreate(saved);
		if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
			try {
				startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
						Uri.parse("package:" + getPackageName()))
						.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
			} catch (Exception err) { /* no settings page */ }
			Toast.makeText(this, "Allow Capri to install apps, then press PLAY again.", Toast.LENGTH_LONG).show();
			finish();
			return;
		}
		File apk = PojavManager.cacheFile(getApplicationContext());
		if (PojavManager.isReady(getApplicationContext(), apk)) {
			try {
				PojavManager.openInstaller(getApplicationContext(), apk);
			} catch (Exception err) {
				Toast.makeText(this, "Could not open the PojavLauncher installer.", Toast.LENGTH_LONG).show();
			}
		}
		finish();
	}
}
