import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { API_BASE, fetchWithAuth } from '../api';
import { ArrowLeft, Eye, EyeOff, RefreshCw, Search, X } from 'lucide-react';
import ConfirmModal from './ConfirmModal';

const ADMIN_EMAILS = ['keerthivasan.220722@gmail.com', 'a.keerthivasan7676@gmail.com'];

export default function SuperAdminPage() {
  const { user, login, logout, showConfirm } = useApp();
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Reset password form state
  const [targetEmail, setTargetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetStatus, setResetStatus] = useState(null);

  const [deletingUserId, setDeletingUserId] = useState(null);
  const [notice, setNotice] = useState(null);

  // Admin login form state (if not logged in as admin)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  const isAdmin = user && ADMIN_EMAILS.includes(user.email?.trim().toLowerCase());

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    } else {
      setIsLoading(false);
    }
  }, [isAdmin]);

  const loadAdminData = async () => {
    setIsLoading(true);
    setLoadFailed(false);
    try {
      const [usersRes, statsRes] = await Promise.all([
        fetchWithAuth(`${API_BASE}/auth/admin/users`),
        fetchWithAuth(`${API_BASE}/auth/admin/stats`)
      ]);

      if (!usersRes.ok || !statsRes.ok) throw new Error(`Request failed: ${usersRes.status}, ${statsRes.status}`);
      setUsers(await usersRes.json());
      setStats(await statsRes.json());
    } catch (err) {
      console.error('Failed to load admin data:', err);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail.trim().toLowerCase(), password: adminPassword })
      });
      const data = await res.json();
      if (res.ok) {
        login(data.user, data.access_token, data.refresh_token);
      } else {
        setLoginError(data.detail || 'Invalid admin credentials');
      }
    } catch (err) {
      console.error(err);
      setLoginError('Server connection failed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!targetEmail || !newPassword) return;

    setIsResetting(true);
    setResetStatus(null);
    try {
      const res = await fetchWithAuth(`${API_BASE}/auth/admin/set-password`, {
        method: 'POST',
        body: JSON.stringify({
          email: targetEmail.trim().toLowerCase(),
          password: newPassword
        })
      });

      const data = await res.json();
      if (res.ok) {
        setNotice({
          type: 'success',
          message: data.message || `Password successfully updated for ${targetEmail}!`
        });
        setNewPassword('');
        setTargetEmail('');
      } else {
        setResetStatus({
          type: 'error',
          message: data.detail || 'Failed to update password.'
        });
      }
    } catch (err) {
      console.error(err);
      setResetStatus({
        type: 'error',
        message: 'Network error occurred.'
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleAdminDeleteUser = async (targetUser) => {
    const confirmed = await showConfirm(
      `This erases ${targetUser.email} and all their expenses, budgets, goals and settings. It cannot be undone.`,
      'Delete this person?',
      'Delete for good',
      true
    );
    if (!confirmed) return;

    setDeletingUserId(targetUser.id);
    setNotice(null);
    try {
      const res = await fetchWithAuth(`${API_BASE}/auth/admin/users/${targetUser.id}`, {
        method: 'DELETE'
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNotice({
          type: 'success',
          message: data.message || `User ${targetUser.email} has been permanently deleted.`
        });
        loadAdminData();
      } else {
        setNotice({
          type: 'error',
          message: data.detail || `Failed to delete user ${targetUser.email}.`
        });
      }
    } catch (err) {
      console.error(err);
      setNotice({
        type: 'error',
        message: 'Network error occurred while deleting user.'
      });
    } finally {
      setDeletingUserId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q))
    );
  });

  const openReset = (email) => {
    setTargetEmail(email);
    setNewPassword('');
    setShowPassword(false);
    setResetStatus(null);
  };

  if (!isAdmin) {
    return (
      <main className="flex min-h-screen flex-col justify-center bg-surface px-5 py-10 dark:bg-night">
        <div className="mx-auto w-full max-w-sm">
          <img src="/app-icon-512.png" alt="" className="h-12 w-12 rounded-xl" />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">MyMoney admin</h1>
          {user ? (
            <div className="mt-2 space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <p>You are signed in as {user.email}, which is not an admin account.</p>
              <button type="button" onClick={logout} className="btn-primary w-full sm:!min-h-[44px] sm:!text-sm">Sign out</button>
            </div>
          ) : (
            <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-email" className="form-label">Email</label>
                <input id="admin-email" type="email" autoComplete="username" required value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} className="form-input min-h-[44px]" />
              </div>
              <div>
                <label htmlFor="admin-password" className="form-label">Password</label>
                <input id="admin-password" type="password" autoComplete="current-password" required value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} className="form-input min-h-[44px]" />
              </div>
              {loginError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">{loginError}</p>}
              <button type="submit" disabled={isLoggingIn} className="btn-primary w-full sm:!min-h-[44px] sm:!text-sm">{isLoggingIn ? 'Signing in' : 'Sign in'}</button>
            </form>
          )}
          <a href="/" className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm text-content-muted hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to MyMoney
          </a>
        </div>
      </main>
    );
  }

  const figures = stats && [
    ['People', stats.total_users.toLocaleString()],
    ['Expenses recorded', stats.total_expenses.toLocaleString()],
    ['Money tracked', `₹${Math.round(stats.total_amount || 0).toLocaleString()}`]
  ];
  const isFirstLoad = isLoading && users.length === 0;
  const rowButton = 'min-h-[44px] rounded-lg px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 md:min-h-[36px]';

  return (
    <div className="min-h-screen bg-surface text-slate-900 dark:bg-night dark:text-white">
      <header className="border-b border-border-subtle bg-white dark:border-night-line dark:bg-night-raised">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <img src="/app-icon-512.png" alt="" className="h-9 w-9 rounded-lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-semibold">Admin</h1>
            <p className="truncate text-xs text-content-muted dark:text-slate-400">{user.email}</p>
          </div>
          <button type="button" onClick={loadAdminData} disabled={isLoading} aria-label="Refresh" className="icon-btn">
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <a href="/" className="btn-secondary">Back to MyMoney</a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
          {(figures || [['People'], ['Expenses recorded'], ['Money tracked']]).map(([label, value]) => (
            <div key={label} className="last:col-span-2 sm:last:col-span-1">
              <dt className="text-sm text-content-muted dark:text-slate-400">{label}</dt>
              <dd className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">
                {value ?? <span className="inline-block h-6 w-20 rounded bg-slate-200 dark:bg-night-control" />}
              </dd>
            </div>
          ))}
        </dl>

        {notice && (
          <div role="status" className={`flex items-center justify-between gap-3 rounded-xl py-1 pl-4 pr-1 text-sm ${notice.type === 'success' ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100' : 'bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-100'}`}>
            <span className="min-w-0 break-words">{notice.message}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="icon-btn shrink-0"><X className="h-4 w-4" /></button>
          </div>
        )}

        <section className="overflow-hidden rounded-card border border-border-subtle bg-white dark:border-night-line dark:bg-night-raised">
          <div className="flex flex-col gap-3 border-b border-border-subtle p-4 dark:border-night-line sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold">{searchQuery ? `${filteredUsers.length} of ${users.length} people` : 'People'}</h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input type="search" aria-label="Search people" placeholder="Name or email" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="form-input min-h-[44px] !pl-9 md:min-h-[36px]" />
            </div>
          </div>

          {loadFailed && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <span>Could not load the latest list. The server may be waking up.</span>
              <button type="button" onClick={loadAdminData} className="btn-secondary">Try again</button>
            </div>
          )}

          <ul aria-busy={isLoading} className="divide-y divide-slate-100 dark:divide-night-line">
            {isFirstLoad && Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="space-y-2 p-4" aria-hidden="true">
                <span className="block h-4 w-40 rounded bg-slate-200 dark:bg-night-control" />
                <span className="block h-3 w-56 rounded bg-slate-100 dark:bg-night-control/60" />
              </li>
            ))}
            {!isLoading && !loadFailed && filteredUsers.length === 0 && (
              <li className="p-8 text-center text-sm text-content-muted dark:text-slate-400">Nobody matches that search.</li>
            )}
            {filteredUsers.map((u) => (
              <li key={u.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-center md:gap-4 md:py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <span className="truncate">{u.name || 'No name'}</span>
                    {u.is_admin && <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Admin</span>}
                  </p>
                  <p className="truncate text-sm text-content-muted dark:text-slate-400">{u.email}</p>
                </div>
                <p className="text-sm tabular-nums text-content-muted dark:text-slate-400 md:w-64 md:text-right">
                  {(u.expense_count || 0).toLocaleString()} {u.expense_count === 1 ? 'expense' : 'expenses'}
                  {u.created_at && `, joined ${new Date(u.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`}
                </p>
                <div className="-ml-3 flex md:ml-0 md:w-48 md:justify-end">
                  <button type="button" onClick={() => openReset(u.email)} aria-label={`Set password for ${u.email}`} className={`${rowButton} text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-night-control`}>Set password</button>
                  {!u.is_admin && (
                    <button type="button" onClick={() => handleAdminDeleteUser(u)} disabled={deletingUserId === u.id} aria-label={`Delete ${u.email}`} className={`${rowButton} text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-night-control`}>
                      {deletingUserId === u.id ? 'Deleting' : 'Delete'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      {targetEmail && (
        <div className="sheet-backdrop">
          <form role="dialog" aria-modal="true" aria-labelledby="reset-title" onSubmit={handleResetPassword} className="glass-modal sheet sm:max-w-sm">
            <div>
              <h2 id="reset-title" className="text-lg font-semibold">Set a new password</h2>
              <p className="mt-1 break-words text-sm text-content-muted dark:text-slate-400">For {targetEmail}. Their old password stops working.</p>
            </div>
            <div>
              <label htmlFor="new-password" className="form-label">New password</label>
              <div className="relative">
                <input id="new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" autoFocus required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="form-input min-h-[44px] !pr-12" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="icon-btn absolute right-0 top-1/2 -translate-y-1/2">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {resetStatus && <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">{resetStatus.message}</p>}
            <div className="flex gap-3">
              <button type="button" onClick={() => setTargetEmail('')} className="btn-secondary flex-1 sm:!min-h-[40px]">Cancel</button>
              <button type="submit" disabled={isResetting || !newPassword} className="btn-primary flex-1 sm:!min-h-[40px]">{isResetting ? 'Saving' : 'Set password'}</button>
            </div>
          </form>
        </div>
      )}
      <ConfirmModal />
    </div>
  );
}
