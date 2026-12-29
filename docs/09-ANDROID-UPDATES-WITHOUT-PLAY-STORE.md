# Updating an Android app without the Play Store

How MyMoney updates itself from GitHub Releases, written so another app can copy it.
The code below is the code MyMoney v1.0.10 ships, with names swapped for placeholders.

Replace everywhere: `YOUR_ORG/YOUR_REPO`, `com.example.yourapp`, `yourapp_`, `Your App`.
It is written for Capacitor + React. For another stack, keep the two Java classes' logic and rebuild the thin layer around them.

## What the user sees

| Step | On screen | User does |
|---|---|---|
| 1. New version found | Card on the home page: "Version 1.0.10 is ready", with the size | Taps **Update now** (or X, which hides this version only) |
| 2. Download | Progress bar, "43% of 4.2 MB", Cancel | Nothing |
| 3. First time only | "Allow Your App to install its update", button to Android settings | Turns on **Allow from this source**, comes back |
| 4. Install | "Installing version 1.0.10" | Usually nothing on Android 12+. Older phones show Android's own **Update** screen |
| 5. Done | Android closes the app | Opens it again. Data is still there |

What is automatic: checking (on open, then hourly), the step from download to install, and carrying on after the permission is allowed.
What is not: the user always taps **Update now**, and Android does not reopen the app afterwards.
Android may still show its confirm screen on any version, so the code must always handle it.

The same card is always in Settings, with "Check for updates".

## How it fits together

```text
Build signed APK -> GitHub Release v1.0.10 (APK attached)
                          |
      api.github.com/repos/YOUR_ORG/YOUR_REPO/releases/latest
                          |
App opens / every hour -> compare tag with installed version
                          | newer
                    "Update now" tapped
                          |
        Native download to cache, sends percent to the screen
                          |
        Check: right app? newer versionCode?
                          |
        Install permission? -- no --> Android settings --> back --+
                          | yes                                   |
        PackageInstaller session <--------------------------------+
                          |
     silent install, or Android's confirm screen -> app closes, updated
```

States: `idle, checking, current, available, downloading, permission, installing, ready, error`.
`ready` means downloaded but the user cancelled Android's screen, so they can install without downloading again.

## Rules that must not be broken

1. **Same signing key for every release.** A different key makes Android refuse the update; users would have to uninstall and lose local data. The only way to change it is `apksigner rotate`, which needs the old key (see section 7). Back the key up in two places. Never commit it.
2. **`versionCode` goes up every release.** `versionName` must match the Git tag (`1.0.10` and `v1.0.10`).
3. **The first version containing this code is installed by hand.** Older installs cannot update themselves.
4. **The repository (or at least its releases) must be public.** Never put a GitHub token in the app: anyone can extract it.
5. **Check the built APK before publishing.** A failed build can leave the previous APK in the output folder.

## 1. Android permissions

In `AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />
<uses-permission android:name="android.permission.UPDATE_PACKAGES_WITHOUT_USER_ACTION" />
```

Android skips its confirm screen only when all of these are true ([Android documentation](https://developer.android.com/reference/android/content/pm/PackageInstaller.SessionParams)):

- the phone has Android 12 (API 31) or newer
- the session asks for `USER_ACTION_NOT_REQUIRED`
- both permissions above are declared, and the user has allowed installs from the app
- the app is updating itself
- the new APK targets a recent enough API: 29 on Android 12, 30 on 13, 31 on 14, 33 on 15, 34 on 16, 35 on 17. This rises over time

MyMoney uses `minSdk 24`, `compileSdk 36`, `targetSdk 35`.

## 2. Downloader: `ApkDownloader.java`

Only accepts this repository's release links, stays on https, has time limits, and writes to a `.part` file so a broken download is never installed.

```java
package com.example.yourapp;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.atomic.AtomicBoolean;

/** Downloads an app update. Every wait has a limit, so a bad connection ends in an error and never a hang. */
final class ApkDownloader {
    static final String RELEASES = "https://github.com/YOUR_ORG/YOUR_REPO/releases/download/";
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 20_000;
    private static final int MAX_REDIRECTS = 5;

    interface Progress {
        void onPercent(int percent);
    }

    private ApkDownloader() {}

    static boolean isTrusted(String url) {
        return url != null && url.startsWith(RELEASES) && url.endsWith(".apk") && !url.contains("..");
    }

    static void download(String url, File target, AtomicBoolean cancelled, Progress progress) throws IOException {
        if (!isTrusted(url)) throw new IOException("This is not one of our releases");
        HttpURLConnection connection = open(url);
        File partial = new File(target.getPath() + ".part");
        try {
            long total = connection.getContentLengthLong();
            long done = 0;
            int lastPercent = -1;
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(partial)) {
                byte[] buffer = new byte[64 * 1024];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    if (cancelled.get()) throw new IOException("Cancelled");
                    out.write(buffer, 0, read);
                    done += read;
                    int percent = total > 0 ? (int) (done * 100 / total) : 0;
                    if (percent != lastPercent) {
                        lastPercent = percent;
                        progress.onPercent(percent);
                    }
                }
            }
            if (done == 0 || (total > 0 && done != total)) throw new IOException("The download was cut short");
            if (target.exists() && !target.delete()) throw new IOException("Could not replace the old download");
            if (!partial.renameTo(target)) throw new IOException("Could not save the download");
        } finally {
            connection.disconnect();
            partial.delete();
        }
    }

    // GitHub sends release files on to its own file server, so follow that by hand and stay on https
    private static HttpURLConnection open(String url) throws IOException {
        URL current = new URL(url);
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            if (!"https".equals(current.getProtocol())) throw new IOException("The download link is not secure");
            HttpURLConnection connection = (HttpURLConnection) current.openConnection();
            connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
            connection.setReadTimeout(READ_TIMEOUT_MS);
            connection.setInstanceFollowRedirects(false);
            int status = connection.getResponseCode();
            if (status == HttpURLConnection.HTTP_OK) return connection;
            String next = connection.getHeaderField("Location");
            connection.disconnect();
            if (status < 300 || status >= 400 || next == null) throw new IOException("GitHub answered with error " + status);
            current = new URL(current, next);
        }
        throw new IOException("The download link kept redirecting");
    }
}
```

## 3. Installer: `AppUpdatePlugin.java`

```java
package com.example.yourapp;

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
    private static final String INSTALL_RESULT = "com.example.yourapp.INSTALL_RESULT";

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
            try (InputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("update", 0, apk.length())) {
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
        return new File(getContext().getCacheDir(), "updates/update.apk");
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
```

Register it in `MainActivity`, before `super.onCreate`:

```java
@Override
public void onCreate(Bundle savedInstanceState) {
    registerPlugin(AppUpdatePlugin.class);
    super.onCreate(savedInstanceState);
}
```

## 4. Update logic: `src/native/appUpdate.js`

Needs `@capacitor/app` (`npm install @capacitor/app`, then `npx cap sync android`).

```js
import { useEffect, useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';

const isNativeApp = Capacitor.isNativePlatform();

const LATEST_URL = 'https://api.github.com/repos/YOUR_ORG/YOUR_REPO/releases/latest';
const DISMISSED_KEY = 'yourapp_update_dismissed';
const HOUR = 60 * 60 * 1000;

const Native = registerPlugin('AppUpdate');

// status: idle | checking | current | available | downloading | permission | installing | ready | error
// failed says what went wrong: 'check' | 'download' | 'install'
let state = {
  status: 'idle', installed: '', latest: '', size: '', url: '', percent: 0, error: '', failed: '',
  dismissed: localStorage.getItem(DISMISSED_KEY) || ''
};
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((notify) => notify());
};
const subscribe = (notify) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export function isNewerVersion(remote, local) {
  const parts = (version) => String(version || '').replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const [a, b] = [parts(remote), parts(local)];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return false;
}

const isBusy = () => ['checking', 'downloading', 'permission', 'installing', 'ready'].includes(state.status);

export async function checkForUpdate() {
  if (isBusy()) return;
  set({ status: 'checking', error: '', failed: '' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const installed = isNativeApp ? (await App.getInfo()).version : state.installed;
    set({ installed });
    const res = await fetch(LATEST_URL, { headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const release = await res.json();
    const apk = release.assets?.find((asset) => asset.name?.endsWith('.apk'));
    const latest = (release.tag_name || '').replace(/^v/, '');
    if (!apk || !isNewerVersion(latest, installed)) {
      set({ status: 'current', latest });
      return;
    }
    set({ status: 'available', latest, url: apk.browser_download_url, size: `${(apk.size / 1048576).toFixed(1)} MB` });
  } catch (err) {
    console.warn('Update check failed:', err);
    set({ status: 'error', failed: 'check', error: 'Could not check for updates. Check your internet and try again.' });
  } finally {
    clearTimeout(timeout);
  }
}

export async function installUpdate() {
  if (state.status === 'installing') return;
  set({ status: 'installing', error: '', failed: '' });
  try {
    const { needsPermission } = await Native.install();
    if (needsPermission) set({ status: 'permission' });
  } catch (err) {
    set({ status: 'error', failed: 'install', error: err.message });
  }
}

export async function startUpdate() {
  if (state.status === 'downloading') return;
  set({ status: 'downloading', percent: 0, error: '', failed: '' });
  let progress;
  try {
    progress = await Native.addListener('progress', ({ percent }) => set({ percent }));
    await Native.download({ url: state.url });
  } catch (err) {
    console.warn('Update download failed:', err);
    if (err.code === 'CANCELLED') set({ status: 'available' });
    else set({ status: 'error', failed: 'download', error: 'The download did not finish. Check your internet and try again.' });
    return;
  } finally {
    progress?.remove();
  }
  await installUpdate();
}

export const cancelUpdate = () => Native.cancel();

export async function allowInstalls() {
  try {
    await Native.openInstallSettings();
  } catch (err) {
    set({ status: 'error', failed: 'install', error: err.message });
  }
}

export function dismissUpdate() {
  localStorage.setItem(DISMISSED_KEY, state.latest);
  set({ dismissed: state.latest });
}

// Checks when the app opens and hourly, and carries on by itself once installs have been allowed
export function useUpdateWatcher() {
  useEffect(() => {
    if (!isNativeApp) return undefined;
    checkForUpdate();
    // A finished install closes the app, so only the other endings come back here
    const failure = Native.addListener('installFailed', ({ cancelled, noSpace }) => {
      if (cancelled) set({ status: 'ready' });
      else set({
        status: 'error', failed: 'install',
        error: noSpace ? 'Your phone is out of space. Free some up and try again.' : 'Android could not install the update. Try again.'
      });
    });
    const timer = setInterval(checkForUpdate, HOUR);
    const handleReturn = () => {
      if (document.visibilityState === 'visible' && state.status === 'permission') installUpdate();
    };
    document.addEventListener('visibilitychange', handleReturn);
    return () => {
      clearInterval(timer);
      failure.then((listener) => listener.remove());
      document.removeEventListener('visibilitychange', handleReturn);
    };
  }, []);
}

export function useAppUpdate() {
  return useSyncExternalStore(subscribe, () => state);
}

// Lets the browser preview and tests show each step without a phone
if (import.meta.env.DEV) window.__setAppUpdate = set;
```

Call `useUpdateWatcher()` once, in the top component.

## 5. Screen: `AppUpdateNotice.jsx`

`<AppUpdateNotice />` goes at the top of the home page and `<AppUpdateSettings />` in Settings. Classes are Tailwind with MyMoney's own colours; restyle freely, keep the states.

```jsx
import React from 'react';
import { X } from 'lucide-react';
import {
  allowInstalls, cancelUpdate, checkForUpdate, dismissUpdate, installUpdate, startUpdate, useAppUpdate
} from '../../native/appUpdate';

const mainButton = 'min-h-[48px] px-5 rounded-xl bg-emerald-700 text-white text-sm font-semibold active:opacity-80 dark:bg-emerald-600';
const quietButton = 'min-h-[48px] px-3 text-sm font-medium text-emerald-800 active:opacity-60 dark:text-emerald-300';

function Steps({ update }) {
  const { status, latest, size, percent, error, failed } = update;

  if (status === 'downloading') {
    return (
      <>
        <p className="text-base font-medium">Downloading version {latest}</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-night-active" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Download progress">
          <div className="h-full origin-left rounded-full bg-emerald-600 transition-transform duration-200" style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
        <div className="-mb-2 mt-1 flex items-center justify-between">
          <span className="text-sm tabular-nums text-content-muted dark:text-slate-400">{percent}% of {size}</span>
          <button type="button" onClick={cancelUpdate} className={`${quietButton} -mr-3`}>Cancel</button>
        </div>
      </>
    );
  }
  if (status === 'permission') {
    return (
      <>
        <p className="text-base font-medium">Allow Your App to install its update</p>
        <p className="mt-1 text-sm text-content-muted dark:text-slate-400">
          Android asks this once. Turn on "Allow from this source", then come back here.
        </p>
        <button type="button" onClick={allowInstalls} className={`${mainButton} mt-3`}>Open Android settings</button>
      </>
    );
  }
  if (status === 'installing') {
    return (
      <>
        <p className="text-base font-medium">Installing version {latest}</p>
        <p className="mt-1 text-sm text-content-muted dark:text-slate-400">Your App closes when it is done. Open it again to use the new version.</p>
      </>
    );
  }
  if (status === 'ready') {
    return (
      <>
        <p className="text-base font-medium">Version {latest} is downloaded</p>
        <button type="button" onClick={installUpdate} className={`${mainButton} mt-3`}>Install now</button>
      </>
    );
  }
  if (status === 'error') {
    const retry = { check: checkForUpdate, download: startUpdate, install: installUpdate }[failed];
    return (
      <>
        <p className="text-base font-medium">{failed === 'check' ? 'Update check failed' : 'The update stopped'}</p>
        <p className="mt-1 text-sm text-content-muted dark:text-slate-400">{error}</p>
        <button type="button" onClick={retry} className={`${mainButton} mt-3`}>Try again</button>
      </>
    );
  }
  return (
    <>
      <p className="text-base font-medium">Version {latest} is ready</p>
      <p className="mt-0.5 text-sm text-content-muted dark:text-slate-400">{size} download. Your records stay as they are.</p>
      <button type="button" onClick={startUpdate} className={`${mainButton} mt-3`}>Update now</button>
    </>
  );
}

// Shown on the home page while there is something to do
export function AppUpdateNotice() {
  const update = useAppUpdate();
  const { status, latest, dismissed, failed } = update;
  const isOpen = ['downloading', 'permission', 'installing', 'ready'].includes(status)
    || (status === 'available' && dismissed !== latest)
    || (status === 'error' && failed !== 'check');
  if (!isOpen) return null;

  return (
    <section className="relative rounded-card bg-emerald-50 p-4 text-slate-900 dark:bg-night-raised dark:text-white" aria-label="App update" aria-live="polite">
      <Steps update={update} />
      {status === 'available' && (
        <button type="button" onClick={dismissUpdate} aria-label="Not now" className="absolute right-1 top-1 flex h-12 w-12 items-center justify-center text-slate-500 active:opacity-60 dark:text-slate-400">
          <X className="h-5 w-5" />
        </button>
      )}
    </section>
  );
}

// Always visible in Settings
export function AppUpdateSettings() {
  const update = useAppUpdate();
  const { status, installed } = update;
  const hasStep = !['idle', 'checking', 'current'].includes(status);

  return (
    <section className="app-card" aria-live="polite">
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">App version</h3>
      <p className="mt-1 text-sm text-content-muted dark:text-slate-400">
        You have version {installed || 'unknown'}{status === 'current' && ', the latest one'}.
      </p>
      {hasStep ? (
        <div className="mt-4 border-t border-border-subtle pt-4 text-slate-900 dark:border-night-line dark:text-white">
          <Steps update={update} />
        </div>
      ) : (
        <button type="button" onClick={checkForUpdate} disabled={status === 'checking'} className="btn-secondary mt-3 !min-h-[48px] !px-4 !text-sm">
          {status === 'checking' ? 'Checking' : 'Check for updates'}
        </button>
      )}
    </section>
  );
}
```

## 6. Download page for new users

A share link such as `https://your-site/download` opens a page that starts the download on Android phones and shows the install steps.
The page points to a fixed address, and the host forwards it to the newest release. On Vercel, in `vercel.json`:

```json
{
  "redirects": [
    {
      "source": "/downloads/yourapp.apk",
      "destination": "https://github.com/YOUR_ORG/YOUR_REPO/releases/latest/download/app-release.apk",
      "permanent": false
    }
  ]
}
```

```js
const APK_URL = '/downloads/yourapp.apk';
const isAndroid = /android/i.test(navigator.userAgent);

useEffect(() => {
  if (!isAndroid) return undefined;
  const timer = setTimeout(() => { window.location.href = APK_URL; }, 600);
  return () => clearTimeout(timer);
}, []);
```

- Keep the APK's file name the same in every release (`app-release.apk`), or this link breaks.
- Always show a download button too. Some chat apps block downloads, so tell people to open the page in Chrome.
- A website can only start the download. The person still opens the file and taps Install.

## 7. Making a release

1. Raise `versionCode` and `versionName`. MyMoney: `python3 scripts/bump_version.py patch`.
2. Build the web app with its production settings present. Values such as `VITE_GOOGLE_CLIENT_ID` are baked in at build time.
3. Build and sign. This project's Gradle needs Java 21; Java 25 fails with "Unsupported class file major version 69".

   ```bash
   npm run build && npx cap sync android && cd android && JAVA_HOME=/path/to/jdk-21 ./gradlew assembleRelease
   ```

   MyMoney changed its signing key in v1.1.0, so every build is signed again with both keys. The old key only vouches for the new one, which lets phones update without reinstalling. Publish the signed file, not Gradle's:

   ```bash
   scripts/sign_release.sh android/app/build/outputs/apk/release/app-release.apk /path/to/signed/app-release.apk
   ```

   A new key also needs its SHA-1 added as an Android client in Google Cloud, or Google login stops working in the app.

4. Check the version and the signing key. The SHA-256 must equal the previous release's.

   ```bash
   aapt2 dump badging app-release.apk | head -1
   ```

   ```bash
   apksigner verify --print-certs app-release.apk
   ```

5. Commit, push, then publish with the APK attached in the same step:

   ```bash
   gh release create v1.0.10 app-release.apk --title v1.0.10 --notes-file notes.md --latest
   ```

6. Download through the public link and compare its checksum. When v1.0.10 came out, the link kept serving v1.0.9 for several minutes.

**Building on GitHub instead.** The workflow needs these repository secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`, plus every build-time web setting. Without them the build fails, which is what currently happens in MyMoney, so its releases are built on a computer. Do not run both ways for the same tag.

## Problems and causes

| What happens | Cause |
|---|---|
| "App not installed" or a signature conflict | Signed with a different key |
| "You already have this version" | `versionCode` was not raised |
| No update offered | Release is a draft or pre-release, has no `.apk`, or the tag is not newer |
| "GitHub answered 403" | GitHub allows 60 checks an hour per internet address without a login; people on one shared network share it. Hourly checks are fine, minutes are not |
| Confirm screen on every update | Android 11 or older, or a silent-install condition above is not met |
| Play Protect warning | Normal for apps from outside the Play Store; mostly on the first install |
| Update card missing in a browser | Correct: it runs only in the installed app |

## Before relying on this

- **Developer verification.** From 30 September 2026 Google requires verified developers for installs in Brazil, Indonesia, Singapore and Thailand, and plans to expand worldwide in 2027. Apps outside the Play Store register the package name and signing key in the Android Developer Console. A limited account covers up to 50 devices. [Current rules](https://developer.android.com/developer-verification)
- **Do not ship this updater in a Play Store build.** Google Play does not allow apps from the store to update themselves another way.
- **Protect the GitHub account** with two-step login. Whoever can publish a release can offer users an update, though without the signing key Android refuses it.

## Checklist for the new app

- [ ] Signing key created and backed up twice, not in Git
- [ ] Permissions, both Java classes, plugin registered
- [ ] Release address changed in `ApkDownloader.java` **and** `appUpdate.js`
- [ ] Watcher in the top component, card on home and in Settings
- [ ] Version A installed by hand, version B published, A updates to B on a real phone
- [ ] Tested: cancel, no internet mid-download, permission refused, Android's screen cancelled
- [ ] Tested on Android 11 or older and on Android 12 or newer
- [ ] Data still there after the update
