const KEY = 'mymoney_app_downloaded';

// Storage can be blocked in private windows; the banner then simply shows again
export function hasDownloadedApp() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberDownload() {
  try {
    localStorage.setItem(KEY, '1');
  } catch { /* ignore */ }
}
