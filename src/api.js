const isNativeApp = typeof window !== 'undefined' && (
  window.Capacitor?.isNativePlatform?.() ||
  window.location.protocol === 'capacitor:' ||
  window.location.origin.includes('capacitor://')
);

// If running inside native Android/iOS app or on production web, route to Render backend.
// Only use local port 8000 if explicitly developing in desktop browser at localhost.
const API_BASE = !isNativeApp && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:8000/api'
  : 'https://mymoney-jd0n.onrender.com/api';

// The phone app has its own screens. In local development, localStorage mymoney_preview_app=1 shows them in a browser.
const isAppUi = isNativeApp || (import.meta.env.DEV && localStorage.getItem('mymoney_preview_app') === '1');

export { API_BASE, isNativeApp, isAppUi };

const TOKEN_KEY = 'mymoney_token';
const REFRESH_KEY = 'mymoney_refresh_token';
export const SESSION_RENEWED = 'mymoney:session-renewed';

export function saveSession(accessToken, refreshToken) {
  localStorage.setItem(TOKEN_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  else localStorage.removeItem(REFRESH_KEY);
  window.dispatchEvent(new CustomEvent(SESSION_RENEWED, { detail: accessToken }));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

let renewal = null;

// Resolves to false only when the server refuses. Connection problems throw, so being
// offline or a sleeping server never signs anyone out.
function renewSession() {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return Promise.resolve(false);
  renewal ??= (async () => {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken })
    });
    if (res.status === 401) return false;
    if (!res.ok) throw new Error(`Could not renew the session: ${res.status}`);
    const session = await res.json();
    // Logged out while this was running, or another tab renewed first
    const current = localStorage.getItem(REFRESH_KEY);
    if (current !== refreshToken) return Boolean(current);
    saveSession(session.access_token, session.refresh_token);
    return true;
  })().finally(() => { renewal = null; });
  return renewal;
}

export async function fetchWithAuth(url, options = {}, retries = 2) {
  const response = await fetchWithRetry(url, options, retries);
  if (response.status !== 401 || !(await renewSession())) return response;
  return fetchWithRetry(url, options, retries);
}

async function fetchWithRetry(url, options, retries) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, { ...options, headers });
    return response;
  } catch (err) {
    const isGet = !options.method || options.method.toUpperCase() === 'GET';
    // If a network-level error occurred (cold start, socket drop, timeout) on GET or initial load, retry
    if (retries > 0 && (isGet || err.name === 'TypeError')) {
      await new Promise(res => setTimeout(res, 1200));
      return fetchWithRetry(url, options, retries - 1);
    }
    throw err;
  }
}

