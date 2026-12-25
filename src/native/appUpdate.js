import { useEffect, useSyncExternalStore } from 'react';
import { registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { AppLauncher } from '@capacitor/app-launcher';
import { isNativeApp } from '../api';

const LATEST_URL = 'https://api.github.com/repos/Kv-Logics/MyMoney/releases/latest';
const RELEASES_PAGE = 'https://github.com/Kv-Logics/MyMoney/releases/latest';
const DISMISSED_KEY = 'mymoney_update_dismissed';
const HOUR = 60 * 60 * 1000;

const Native = registerPlugin('AppUpdate');

// status: idle | checking | current | available | downloading | permission | ready | error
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

const isBusy = () => ['checking', 'downloading', 'permission', 'ready'].includes(state.status);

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
  try {
    const { needsPermission } = await Native.install();
    set({ status: needsPermission ? 'permission' : 'ready', error: '', failed: '' });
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

export async function openReleasePage() {
  const { completed } = await AppLauncher.openUrl({ url: RELEASES_PAGE }).catch(() => ({ completed: false }));
  if (!completed) set({ status: 'error', failed: 'install', error: 'No browser could be opened on this phone.' });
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
    const timer = setInterval(checkForUpdate, HOUR);
    const handleReturn = () => {
      if (document.visibilityState === 'visible' && state.status === 'permission') installUpdate();
    };
    document.addEventListener('visibilitychange', handleReturn);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleReturn);
    };
  }, []);
}

export function useAppUpdate() {
  return useSyncExternalStore(subscribe, () => state);
}

// Lets the browser preview and tests show each step without a phone
if (import.meta.env.DEV) window.__setAppUpdate = set;
