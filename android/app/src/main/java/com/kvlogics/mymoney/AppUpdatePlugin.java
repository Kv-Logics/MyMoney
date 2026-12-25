package com.kvlogics.mymoney;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/** Downloads a new version inside the app, then hands it to Android's own installer. */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private final AtomicBoolean cancelled = new AtomicBoolean(false);

    @PluginMethod
    public void download(PluginCall call) {
        if (!busy.compareAndSet(false, true)) {
            call.reject("A download is already running");
            return;
        }
        cancelled.set(false);
        String url = call.getString("url");
        worker.execute(() -> {
            File apk = apkFile();
            try {
                File folder = apk.getParentFile();
                if (!folder.isDirectory() && !folder.mkdirs()) throw new Exception("No space to save the update");
                ApkDownloader.download(url, apk, cancelled, percent ->
                    notifyListeners("progress", new JSObject().put("percent", percent)));
                checkIsUpdate(apk);
                call.resolve();
            } catch (Exception e) {
                apk.delete();
                call.reject(e.getMessage() == null ? "The download failed" : e.getMessage(), cancelled.get() ? "CANCELLED" : "FAILED");
            } finally {
                busy.set(false);
            }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelled.set(true);
        call.resolve();
    }

    /** Resolves with needsPermission when Android wants the user to allow installs from this app first. */
    @PluginMethod
    public void install(PluginCall call) {
        File apk = apkFile();
        if (!apk.exists()) {
            call.reject("The downloaded update is gone. Download it again.");
            return;
        }
        if (!canInstall()) {
            call.resolve(new JSObject().put("needsPermission", true));
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            Intent intent = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(intent);
            call.resolve(new JSObject().put("needsPermission", false));
        } catch (Exception e) {
            call.reject("Android could not open the installer");
        }
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())));
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Android could not open its settings");
        }
    }

    @Override
    protected void handleOnDestroy() {
        cancelled.set(true);
        worker.shutdown();
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private File apkFile() {
        return new File(getContext().getCacheDir(), "updates/MyMoney.apk");
    }

    // Android checks the signature itself when installing; this catches broken, foreign or old files earlier
    private void checkIsUpdate(File apk) throws Exception {
        PackageManager packages = getContext().getPackageManager();
        String name = getContext().getPackageName();
        PackageInfo update = packages.getPackageArchiveInfo(apk.getPath(), 0);
        if (update == null || !name.equals(update.packageName)) throw new Exception("The downloaded file is damaged");
        long installed = PackageInfoCompat.getLongVersionCode(packages.getPackageInfo(name, 0));
        if (PackageInfoCompat.getLongVersionCode(update) <= installed) throw new Exception("You already have this version");
    }
}
