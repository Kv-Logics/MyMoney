import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { isAppUi } from '../api';
import GoogleSignInButton, { isGoogleSignInAvailable } from './GoogleSignInButton';
import { AppUpdateSettings } from './app/AppUpdateNotice';
import PinSettings from './PinSettings';
import ReminderSettings from './app/ReminderSettings';
import { Key, Shield, Bell, Send, Copy, Check, Trash2, Sparkles, Terminal, ArrowUpCircle, Download, RefreshCw } from 'lucide-react';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';

export default function SettingsPage() {
  const { user, setUser, settings, setSettings, logout } = useApp();
  const [userEmail, setUserEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [pushStatus, setPushStatus] = useState(null);
  const [reminderTime, setReminderTime] = useState(user?.push_subscription?.reminder_time || '21:00');

  const [pwdStatus, setPwdStatus] = useState(null);
  const [adminStatus, setAdminStatus] = useState(null);
  const [testNotifStatus, setTestNotifStatus] = useState(null);
  const [isTestingNotif, setIsTestingNotif] = useState(false);

  const [apiKeyInfo, setApiKeyInfo] = useState(null);
  const [newGeneratedKey, setNewGeneratedKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [apiKeyLoading, setApiKeyLoading] = useState(false);
  const [apiKeyStatus, setApiKeyStatus] = useState(null);

  // Auto-Update & GitHub Releases State
  const [installedVersion, setInstalledVersion] = useState('1.0.1');
  const [updateStatus, setUpdateStatus] = useState(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  useEffect(() => {
    async function loadVersion() {
      try {
        const info = await App.getInfo();
        if (info?.version) setInstalledVersion(info.version);
      } catch (e) {
        setInstalledVersion('1.0.1');
      }
    }
    loadVersion();
  }, []);

  const handleDownloadApk = async (url) => {
    try {
      await Browser.open({ url });
    } catch (e) {
      window.open(url, '_system');
    }
  };

  const checkGitHubUpdates = async () => {
    setCheckingUpdate(true);
    setUpdateStatus(null);
    try {
      const res = await fetch('https://api.github.com/repos/Kv-Logics/MyMoney/releases/latest');
      if (!res.ok) {
        throw new Error('Could not reach GitHub Releases API');
      }
      const data = await res.json();
      const latestTag = data.tag_name || '';
      const cleanLatest = latestTag.replace(/^v/, '').trim();
      const cleanCurrent = installedVersion.replace(/^v/, '').trim();

      const apkAsset = data.assets?.find(a => a.name?.endsWith('.apk'));

      if (cleanLatest !== cleanCurrent) {
        setUpdateStatus({
          type: 'update-available',
          tag: latestTag,
          title: data.name || latestTag,
          downloadUrl: apkAsset?.browser_download_url || data.html_url,
          releaseUrl: data.html_url,
          body: data.body || '',
          apkName: apkAsset?.name,
          size: apkAsset ? `${(apkAsset.size / (1024 * 1024)).toFixed(1)} MB` : null
        });
      } else {
        setUpdateStatus({
          type: 'up-to-date',
          tag: latestTag || `v${installedVersion}`,
          message: `MyMoney is up to date (v${installedVersion}). You are running the latest version.`
        });
      }
    } catch (err) {
      console.error('Update check failed:', err);
      setUpdateStatus({
        type: 'error',
        message: 'Failed to check GitHub releases: ' + err.message
      });
    } finally {
      setCheckingUpdate(false);
    }
  };

  // Delete Account State
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteStatus, setDeleteStatus] = useState(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    loadApiKeyInfo();
  }, []);

  const loadApiKeyInfo = async () => {
    try {
      const { API_BASE, fetchWithAuth } = await import('../api');
      const res = await fetchWithAuth(`${API_BASE}/auth/api-key`);
      if (res.ok) {
        setApiKeyInfo(await res.json());
      }
    } catch (e) {
      console.error('Failed to load API key info:', e);
    }
  };

  const handleGenerateKey = async () => {
    const failed = { type: 'error', message: 'Could not create a key. Please try again.' };
    setApiKeyLoading(true);
    setApiKeyStatus(null);
    try {
      const { API_BASE, fetchWithAuth } = await import('../api');
      const res = await fetchWithAuth(`${API_BASE}/auth/api-key`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setNewGeneratedKey(data.api_key);
        loadApiKeyInfo();
      } else {
        setApiKeyStatus(failed);
      }
    } catch (e) {
      console.error(e);
      setApiKeyStatus(failed);
    } finally {
      setApiKeyLoading(false);
    }
  };

  const handleRevokeKey = async () => {
    if (!confirm('Are you sure you want to revoke this API key? Existing MCP connections using this key will immediately stop working.')) return;
    setApiKeyLoading(true);
    try {
      const { API_BASE, fetchWithAuth } = await import('../api');
      const res = await fetchWithAuth(`${API_BASE}/auth/api-key`, { method: 'DELETE' });
      if (res.ok) {
        setApiKeyInfo(null);
        setNewGeneratedKey('');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setApiKeyLoading(false);
    }
  };

  // Accounts made with Google have no password, so they confirm with Google
  const confirmsWithGoogle = user?.has_password === false;

  const handleDeleteAccount = async (proof) => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteStatus({ type: 'error', message: 'Please type DELETE to confirm account deletion.' });
      return;
    }

    setIsDeletingAccount(true);
    setDeleteStatus(null);
    try {
      const { API_BASE, fetchWithAuth } = await import('../api');
      const res = await fetchWithAuth(`${API_BASE}/auth/delete-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proof)
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setDeleteStatus({ type: 'success', message: 'Account permanently deleted. Logging out…' });
        setTimeout(() => {
          logout({ forgetWaiting: true });
          window.location.href = '/';
        }, 1200);
      } else {
        setDeleteStatus({ type: 'error', message: data.detail || 'Could not delete the account. Please try again.' });
      }
    } catch (err) {
      console.error('Delete account error:', err);
      setDeleteStatus({ type: 'error', message: 'Network error occurred while deleting account.' });
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const isAdmin = ['keerthivasan.220722@gmail.com', 'a.keerthivasan7676@gmail.com'].includes(user?.email?.trim().toLowerCase());

  // Shared status-banner renderer — one concern, one visual pattern.
  const StatusBanner = ({ status }) => {
    if (!status) return null;
    const tone =
      status.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30'
      : status.type === 'loading' ? 'bg-slate-50 text-slate-700 border-border-subtle dark:bg-night-control/60 dark:text-slate-300 dark:border-night-active'
      : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30';
    return (
      <div className={`px-3 py-2 rounded-lg text-xs border ${tone}`}>
        {status.message}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Left Column */}
        <div className="space-y-6">
          {isAppUi && <ReminderSettings />}
          {/* Configuration */}
          <section className="app-card">
            <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line">
              <h3 className="section-title">Configuration</h3>
              <p className="section-description">Currency and time-zone preferences used across the app.</p>
            </header>

            <div className="space-y-4">
              <div>
                <label className="form-label">Currency symbol</label>
                <select
                  value={settings.currency}
                  onChange={(e) => setSettings(prev => ({ ...prev, currency: e.target.value }))}
                  className="form-input"
                >
                  <option value="₹">Indian Rupee (₹)</option>
                  <option value="$">US Dollar ($)</option>
                </select>
              </div>

              <div>
                <label className="form-label">Default time zone</label>
                <select className="form-input">
                  <option>UTC (Universal Time)</option>
                </select>
              </div>
            </div>
          </section>

          {/* Developer & MCP API Keys */}
          <section className="app-card">
            <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="section-title">
                    <Terminal className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                    <span>Developer & MCP API keys</span>
                  </h3>
                  <p className="section-description">
                    Authenticate Claude Desktop, Cursor, and custom scripts with your MCP key.
                  </p>
                </div>
                <span className="text-[10px] bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium px-2 py-0.5 rounded-md shrink-0">
                  MCP live
                </span>
              </div>
            </header>

            <div className="space-y-4">
              <StatusBanner status={apiKeyStatus} />
              {newGeneratedKey && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg space-y-2">
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> New key generated — copy now, shown once.
                  </span>
                  <div className="flex items-center justify-between bg-slate-900 dark:bg-night text-slate-100 px-3 py-2 rounded-md font-mono text-[11px]">
                    <span className="truncate pr-2">{newGeneratedKey}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(newGeneratedKey);
                        setCopiedKey(true);
                        setTimeout(() => setCopiedKey(false), 2000);
                      }}
                      className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-medium flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 transition-colors duration-150"
                    >
                      {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}

              {apiKeyInfo?.is_active ? (
                <div className="p-3 bg-slate-50 dark:bg-night-control rounded-lg border border-border-subtle dark:border-night-active text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-slate-800 dark:text-slate-100 tabular-nums">{apiKeyInfo.prefix}••••••••</span>
                      <span className="text-[10px] bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded-md font-medium">Active</span>
                    </div>
                    <button
                      type="button"
                      disabled={apiKeyLoading}
                      onClick={handleRevokeKey}
                      className="text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 text-[11px] font-medium flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 rounded transition-colors duration-150"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Revoke
                    </button>
                  </div>
                  <div className="text-[11px] text-content-muted dark:text-slate-500 space-y-0.5 tabular-nums">
                    <p>Created: {new Date(apiKeyInfo.created_at).toLocaleDateString()}</p>
                    <p>Expires: {new Date(apiKeyInfo.expires_at).toLocaleDateString()} (1 year)</p>
                    {apiKeyInfo.last_used && <p>Last used: {new Date(apiKeyInfo.last_used).toLocaleString()}</p>}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-content-muted dark:text-slate-500">No active API key. Generate one to connect MCP clients.</p>
              )}

              <button
                type="button"
                disabled={apiKeyLoading}
                onClick={handleGenerateKey}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white font-medium text-xs rounded-lg transition-colors duration-150 disabled:opacity-50 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              >
                <Key className="w-3.5 h-3.5" /> {apiKeyInfo?.is_active ? 'Rotate / re-generate API key' : 'Generate new MCP API key'}
              </button>
            </div>
          </section>

          {/* Daily reminders */}
          {!isAppUi && (
          <section className="app-card">
            <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line">
              <h3 className="section-title">
                <Shield className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                <span>Daily reminders</span>
              </h3>
              <p className="section-description">
                Receive a personalized daily summary at night directly on your device.
              </p>
            </header>

            <div className="space-y-3">
              <StatusBanner status={pushStatus} />

              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="form-label">Reminder time</label>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="form-input tabular-nums"
                  />
                </div>
                <button
                  onClick={async () => {
                    setPushStatus({ type: 'loading', message: 'Requesting permissions…' });
                    try {
                      const registration = await navigator.serviceWorker.register('/sw.js');
                      const permission = await Notification.requestPermission();
                      if (permission !== 'granted') {
                        setPushStatus({ type: 'error', message: 'Notification permission denied.' });
                        return;
                      }
                      const subscription = await registration.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: 'BIMi_b_1NBMksseVvdVyJF6w0eRn9w157A3CyTo9_WlbwOrwm5LXnHwlQJJzq8C5K03m1Npi5c_VUZ_VQBzZNe0'
                      });

                      const payload = {
                        endpoint: subscription.endpoint,
                        keys: {
                          p256dh: subscription.toJSON().keys.p256dh,
                          auth: subscription.toJSON().keys.auth
                        },
                        reminder_time: reminderTime,
                        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
                      };

                      const { API_BASE, fetchWithAuth } = await import('../api');
                      const res = await fetchWithAuth(`${API_BASE}/push/subscribe`, {
                        method: 'POST',
                        body: JSON.stringify(payload)
                      });
                      if (res.ok) {
                        setPushStatus({ type: 'success', message: 'Daily AI reminders saved.' });
                        const updatedUser = { ...user, push_subscription: payload };
                        setUser(updatedUser);
                        localStorage.setItem('mymoney_user', JSON.stringify(updatedUser));
                      } else {
                        setPushStatus({ type: 'error', message: 'Failed to save subscription to server.' });
                      }
                    } catch (err) {
                      console.error(err);
                      setPushStatus({ type: 'error', message: 'Error: ' + err.message });
                    }
                  }}
                  className="py-2 px-4 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors duration-150 border border-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 whitespace-nowrap"
                >
                  {user?.push_subscription ? 'Update reminders' : 'Enable reminders'}
                </button>
              </div>
            </div>
          </section>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <PinSettings />

          {/* Change password */}
          <section className="app-card">
            <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line">
              <h3 className="section-title">
                <Key className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                <span>Change account password</span>
              </h3>
              <p className="section-description">You will stay signed in. If you use a PIN, you set a new one after this.</p>
            </header>

            <div className="space-y-3">
              <StatusBanner status={pwdStatus} />

              <form onSubmit={async (e) => {
                e.preventDefault();
                setPwdStatus(null);
                const old_pw = e.target.oldPassword.value;
                const new_pw = e.target.newPassword.value;
                if (!old_pw || !new_pw) return;
                try {
                  const { API_BASE, fetchWithAuth, saveSession } = await import('../api');
                  const res = await fetchWithAuth(`${API_BASE}/auth/change-password`, {
                    method: 'POST',
                    body: JSON.stringify({ old_password: old_pw, new_password: new_pw })
                  });
                  if (res.ok) {
                    setPwdStatus({ type: 'success', message: 'Password changed. Your other devices will need to sign in again.' });
                    const session = await res.json();
                    saveSession(session.access_token, session.refresh_token);
                    e.target.reset();
                  } else {
                    setPwdStatus({ type: 'error', message: 'Failed to change password. Check your old password.' });
                  }
                } catch (err) {
                  console.error(err);
                  setPwdStatus({ type: 'error', message: 'Network error occurred.' });
                }
              }} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="form-label">Old password</label>
                    <input type="password" name="oldPassword" required className="form-input" />
                  </div>
                  <div>
                    <label className="form-label">New password</label>
                    <input type="password" name="newPassword" required minLength={6} className="form-input" />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white font-medium text-xs rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                >
                  Update password
                </button>
              </form>
            </div>
          </section>

          {isAdmin && (
            <>
              {/* Admin notification tester */}
              <section className="app-card">
                <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="section-title">
                        <Bell className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                        <span>Notification tester</span>
                      </h3>
                      <p className="section-description">
                        Verify that system notifications appear in this browser.
                      </p>
                    </div>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 dark:bg-night-control dark:text-slate-400 shrink-0">
                      Admin only
                    </span>
                  </div>
                </header>

                <div className="space-y-3">
                  <StatusBanner status={testNotifStatus} />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* 1. Instant Browser Notification */}
                    <button
                      type="button"
                      disabled={isTestingNotif}
                      onClick={async () => {
                        setIsTestingNotif(true);
                        setTestNotifStatus({ type: 'loading', message: 'Requesting permission & triggering alert…' });
                        try {
                          if (!('Notification' in window)) {
                            setTestNotifStatus({ type: 'error', message: 'Notifications are not supported in this browser.' });
                            return;
                          }

                          let permission = Notification.permission;
                          if (permission !== 'granted') {
                            permission = await Notification.requestPermission();
                          }

                          if (permission !== 'granted') {
                            setTestNotifStatus({
                              type: 'error',
                              message: 'Permission denied. Click the lock icon in your browser address bar to allow notifications.'
                            });
                            return;
                          }

                          let shown = false;
                          if ('serviceWorker' in navigator) {
                            try {
                              const reg = await navigator.serviceWorker.getRegistration();
                              if (reg) {
                                await reg.showNotification('MyMoney admin notification', {
                                  body: 'Browser notification is working. Time: ' + new Date().toLocaleTimeString(),
                                  icon: '/favicon.svg',
                                  badge: '/favicon.svg',
                                  vibrate: [200, 100, 200],
                                  data: { url: window.location.href }
                                });
                                shown = true;
                              }
                            } catch (e) {
                              console.warn('Service worker showNotification fallback', e);
                            }
                          }

                          if (!shown) {
                            new Notification('MyMoney admin notification', {
                              body: 'Browser notification is working. Time: ' + new Date().toLocaleTimeString(),
                              icon: '/favicon.svg'
                            });
                          }

                          setTestNotifStatus({
                            type: 'success',
                            message: 'Notification dispatched. Check your desktop / browser alerts.'
                          });
                        } catch (err) {
                          console.error('Test notification error:', err);
                          setTestNotifStatus({ type: 'error', message: 'Error: ' + err.message });
                        } finally {
                          setIsTestingNotif(false);
                        }
                      }}
                      className="py-2 px-3 bg-white dark:bg-night-control border border-border-subtle dark:border-night-active hover:border-slate-400 dark:hover:border-slate-600 text-slate-800 dark:text-slate-100 font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50"
                    >
                      <Bell className="w-4 h-4" /> Trigger browser alert
                    </button>

                    {/* 2. Server WebPush Test */}
                    <button
                      type="button"
                      disabled={isTestingNotif}
                      onClick={async () => {
                        setIsTestingNotif(true);
                        setTestNotifStatus({ type: 'loading', message: 'Sending test push from server…' });
                        try {
                          const { API_BASE, fetchWithAuth } = await import('../api');
                          const res = await fetchWithAuth(`${API_BASE}/push/test`, { method: 'POST' });
                          const data = await res.json().catch(() => ({}));
                          if (res.ok) {
                            setTestNotifStatus({
                              type: 'success',
                              message: data.message || 'Server WebPush dispatched successfully.'
                            });
                          } else {
                            setTestNotifStatus({
                              type: 'error',
                              message: data.detail || 'Failed to send server push. Click "Enable reminders" first to register this browser.'
                            });
                          }
                        } catch (err) {
                          console.error('Server push test error:', err);
                          setTestNotifStatus({ type: 'error', message: 'Server push error: ' + err.message });
                        } finally {
                          setIsTestingNotif(false);
                        }
                      }}
                      className="py-2 px-3 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" /> Test server WebPush
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-border-subtle dark:border-night-line text-[11px] text-content-muted dark:text-slate-500">
                    <span>Permission: <strong className="text-slate-700 dark:text-slate-300 font-mono font-medium">{typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'}</strong></span>
                    <span>WebPush: <strong className="text-emerald-600 dark:text-emerald-400 font-mono font-medium">Ready</strong></span>
                  </div>
                </div>
              </section>

              {/* Admin User Management */}
              <section className="app-card">
                <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="section-title">
                        <Shield className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                        <span>Admin user management</span>
                      </h3>
                      <p className="section-description">Set or override passwords for existing or new users.</p>
                    </div>
                    <a
                      href="/sadmin"
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-night-control dark:hover:bg-night-active text-slate-700 dark:text-slate-300 font-medium text-[11px] rounded-md transition-colors duration-150 flex items-center gap-1 shrink-0"
                    >
                      Open /sadmin →
                    </a>
                  </div>
                </header>

                <div className="space-y-3">
                  <StatusBanner status={adminStatus} />

                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    setAdminStatus(null);
                    if (!userEmail || !newPassword) return;
                    try {
                      const { API_BASE, fetchWithAuth } = await import('../api');
                      const res = await fetchWithAuth(`${API_BASE}/auth/admin/set-password`, {
                        method: 'POST',
                        body: JSON.stringify({ email: userEmail, password: newPassword })
                      });
                      if (res.ok) {
                        setAdminStatus({ type: 'success', message: `Password overridden for ${userEmail}` });
                        setUserEmail('');
                        setNewPassword('');
                      } else {
                        const data = await res.json();
                        setAdminStatus({ type: 'error', message: `Error: ${data.detail || 'Failed to update'}` });
                      }
                    } catch (err) {
                      console.error(err);
                      setAdminStatus({ type: 'error', message: 'Network error occurred.' });
                    }
                  }} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="form-label">User email</label>
                        <input
                          type="email"
                          placeholder="user@example.com"
                          value={userEmail}
                          onChange={(e) => setUserEmail(e.target.value)}
                          className="form-input"
                        />
                      </div>
                      <div>
                        <label className="form-label">Set password</label>
                        <input
                          type="password"
                          placeholder="New password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="form-input"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                    >
                      <Key className="w-4 h-4" /> Upsert password
                    </button>
                  </form>
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      {/* App Version & GitHub Releases Auto-Update */}
      {isAppUi ? <AppUpdateSettings /> : (
        <section className="app-card">
          <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-night-control flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0">
                <ArrowUpCircle className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="section-title">App updates & releases</h3>
                  <span className="text-[10px] bg-slate-100 dark:bg-night-control text-slate-600 dark:text-slate-400 font-mono font-medium px-2 py-0.5 rounded-md tabular-nums">
                    v{installedVersion}
                  </span>
                </div>
                <p className="section-description">
                  Connected to GitHub Releases (<span className="font-mono text-slate-700 dark:text-slate-300">Kv-Logics/MyMoney</span>). Checks for the latest APK.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={checkGitHubUpdates}
              className="py-2 px-3 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white font-medium text-xs rounded-lg transition-colors duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              <span>{checkingUpdate ? 'Checking…' : 'Check for updates'}</span>
            </button>
          </header>

          {updateStatus && (
            <div className={`p-3 rounded-lg text-xs space-y-2 border ${
              updateStatus.type === 'update-available'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                : updateStatus.type === 'up-to-date'
                ? 'bg-slate-50 dark:bg-night-control/60 border-border-subtle dark:border-night-active text-slate-700 dark:text-slate-300'
                : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">
                  {updateStatus.type === 'update-available' && `New version available — ${updateStatus.tag}`}
                  {updateStatus.type === 'up-to-date' && updateStatus.message}
                  {updateStatus.type === 'error' && updateStatus.message}
                </span>
                {updateStatus.type === 'update-available' && (
                  <button
                    type="button"
                    onClick={() => handleDownloadApk(updateStatus.downloadUrl)}
                    className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-md transition-colors duration-150 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download APK {updateStatus.size ? `(${updateStatus.size})` : ''}</span>
                  </button>
                )}
              </div>
              {updateStatus.type === 'update-available' && updateStatus.body && (
                <p className="text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-line border-t border-emerald-500/20 pt-2">
                  {updateStatus.body}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Danger Zone: Delete Account */}
      <section className="app-card border-rose-200 dark:border-rose-500/30">
        <header className="pb-4 mb-4 border-b border-rose-200/60 dark:border-rose-500/20 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-rose-50 dark:bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400 tracking-tight">
                Danger zone — delete account
              </h3>
              <p className="section-description max-w-xl">
                Permanently delete your account and all associated financial records (expenses, monthly budgets, savings goals, profit tracker entries, custom categories, and personal preferences). This action is immediate and cannot be undone.
              </p>
            </div>
          </div>
          {isAdmin ? (
            <span className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap shrink-0">
              Admin accounts cannot be deleted
            </span>
          ) : !showDeleteConfirm ? (
            <button
              type="button"
              onClick={() => {
                setShowDeleteConfirm(true);
                setDeleteStatus(null);
              }}
              className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs rounded-lg transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 shrink-0"
            >
              <Trash2 className="w-4 h-4" /> Delete my account…
            </button>
          ) : null}
        </header>

        {!isAdmin && showDeleteConfirm && (
          <div className="space-y-3">
            <StatusBanner status={deleteStatus} />

            <form onSubmit={(e) => { e.preventDefault(); if (!confirmsWithGoogle) handleDeleteAccount({ password: deletePassword }); }} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {!confirmsWithGoogle && (
                  <div>
                    <label className="form-label">Enter your password to confirm</label>
                    <input
                      type="password"
                      required
                      placeholder="Your current password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      className="form-input focus:border-rose-500/60 focus-visible:ring-rose-500/30"
                    />
                  </div>
                )}
                <div>
                  <label className="form-label">Type <span className="text-rose-600 dark:text-rose-400 font-mono font-medium">DELETE</span> to verify</label>
                  <input
                    type="text"
                    required
                    placeholder="DELETE"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    className="form-input font-mono focus:border-rose-500/60 focus-visible:ring-rose-500/30"
                  />
                </div>
              </div>

              {confirmsWithGoogle && (
                <div className="max-w-sm space-y-2">
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {isGoogleSignInAvailable
                      ? <>Type DELETE, then continue with Google as {user.email}. Your account is deleted right after that.</>
                      : 'Google sign-in is not available here, so this account cannot be deleted from this page.'}
                  </p>
                  {isGoogleSignInAvailable && (
                    <GoogleSignInButton
                      onCredential={(credential) => handleDeleteAccount({ google_credential: credential })}
                      disabled={isDeletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                    />
                  )}
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                {!confirmsWithGoogle && <button
                  type="submit"
                  disabled={isDeletingAccount || !deletePassword || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                  className="py-2 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-medium text-xs rounded-lg transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeletingAccount ? 'Permanently purging data…' : 'Permanently delete my account'}</span>
                </button>}
                <button
                  type="button"
                  disabled={isDeletingAccount}
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeletePassword('');
                    setDeleteConfirmText('');
                    setDeleteStatus(null);
                  }}
                  className="py-2 px-3 bg-white dark:bg-night-control border border-border-subtle dark:border-night-active hover:border-slate-400 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300 font-medium text-xs rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
