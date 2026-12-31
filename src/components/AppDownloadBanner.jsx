import React, { useState, useEffect } from 'react';
import { Smartphone, Download, X, ExternalLink } from 'lucide-react';
import { API_BASE, fetchWithAuth, isNativeApp } from '../api';
import { useApp } from '../context/AppContext';
import { hasDownloadedApp, rememberDownload } from '../appDownload';

const GITHUB_REPO = 'Kv-Logics/MyMoney';
const DISMISS_KEY = 'mymoney_apk_banner_dismissed';

/**
 * Web-only banner that surfaces the latest Android APK release from GitHub
 * so visitors on the website can download the newest build. Hidden inside the
 * native Android app (which has its own in-app auto-updater), and for people who already
 * have the app: the server has seen them use it, or they downloaded it in this browser.
 */
export default function AppDownloadBanner() {
  const { token, isGuest } = useApp();
  const [release, setRelease] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isNativeApp || !token || hasDownloadedApp()) return undefined;
    let cancelled = false;

    (async () => {
      try {
        if (!isGuest) {
          const me = await fetchWithAuth(`${API_BASE}/auth/me`);
          if (!me.ok || (await me.json()).has_app) return;
        }
        const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
          headers: { Accept: 'application/vnd.github.v3+json' }
        });
        if (!res.ok) return;
        const data = await res.json();
        const tag = data.tag_name || '';
        const apkAsset = data.assets?.find(a => a.name?.endsWith('.apk'));
        if (cancelled || !tag) return;

        // Re-show whenever a newer version than the one dismissed is published
        const lastDismissed = localStorage.getItem(DISMISS_KEY);
        if (lastDismissed === tag) setDismissed(true);

        setRelease({
          tag,
          name: data.name || tag,
          downloadUrl: apkAsset?.browser_download_url || data.html_url,
          releaseUrl: data.html_url,
          size: apkAsset ? `${(apkAsset.size / (1024 * 1024)).toFixed(1)} MB` : null
        });
      } catch {
        /* silently skip on network/rate-limit errors */
      }
    })();

    return () => { cancelled = true; };
  }, [token, isGuest]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      if (release?.tag) localStorage.setItem(DISMISS_KEY, release.tag);
    } catch { /* ignore */ }
  };

  if (isNativeApp || !release || dismissed) return null;

  return (
    <div className="animate-slide-in relative overflow-hidden rounded-card bg-white dark:bg-night-raised text-slate-900 dark:text-white border border-border-subtle dark:border-night-line">
      <div className="relative flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-forest flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5 text-forest-mint" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm sm:text-base font-semibold tracking-tight">
                Get MyMoney for Android
              </h4>
              <span className="text-[11px] font-medium text-content-muted dark:text-slate-400">
                {release.tag}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-content-muted dark:text-slate-400 mt-0.5">
              Install the native app for the fastest experience
              {release.size ? ` • APK ${release.size}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={release.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              rememberDownload();
              setDismissed(true);
            }}
            className="btn-primary flex-1 sm:flex-none"
          >
            <Download className="w-4 h-4" />
            <span>Download APK</span>
          </a>
          <a
            href={release.releaseUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="What's new"
            className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-night-control dark:hover:bg-night-active font-medium text-xs rounded-xl transition hidden sm:flex items-center gap-1"
          >
            <span>Notes</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            onClick={handleDismiss}
            title="Dismiss"
            className="icon-btn"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
