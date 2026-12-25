package com.kvlogics.mymoney;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import androidx.core.content.IntentCompat;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/** Downloads a new version inside the app, then has Android install it over this one. */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private static final String INSTALL_RESULT = "com.kvlogics.mymoney.INSTALL_RESULT";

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
        worker.execute(() -> {
            try {
                startInstall(apk);
                call.resolve(new JSObject().put("needsPermission", false));
            } catch (Exception e) {
                call.reject("Android could not start the install");
            }
        });
    }

    // Android 12 and later may install an app's update to itself without asking again.
    // When Android does want a yes, it sends its own confirm screen to installResult.
    private void startInstall(File apk) throws IOException {
        PackageInstaller installer = getContext().getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(getContext().getPackageName());
        params.setSize(apk.length());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("MyMoney", 0, apk.length())) {
                byte[] buffer = new byte[64 * 1024];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                session.fsync(out);
            }
            Intent result = new Intent(INSTALL_RESULT).setPackage(getContext().getPackageName());
            // Android fills in the result, so this has to be changeable
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
            session.commit(PendingIntent.getBroadcast(getContext(), id, result, flags).getIntentSender());
        } catch (IOException | RuntimeException e) {
            installer.abandonSession(id);
            throw e;
        }
    }

    private final BroadcastReceiver installResult = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (status == PackageInstaller.STATUS_SUCCESS) return;
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_INTENT, Intent.class);
                try {
                    getActivity().startActivity(confirm);
                    return;
                } catch (RuntimeException e) {
                    Logger.error("Could not show the install screen", e);
                }
            }
            Logger.warn("Update not installed: " + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            notifyListeners("installFailed", new JSObject()
                .put("cancelled", status == PackageInstaller.STATUS_FAILURE_ABORTED)
                .put("noSpace", status == PackageInstaller.STATUS_FAILURE_STORAGE));
        }
    };

    @Override
    public void load() {
        ContextCompat.registerReceiver(getContext(), installResult, new IntentFilter(INSTALL_RESULT), ContextCompat.RECEIVER_NOT_EXPORTED);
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
        getContext().unregisterReceiver(installResult);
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
