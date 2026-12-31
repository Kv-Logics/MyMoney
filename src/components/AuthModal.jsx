import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { API_BASE } from '../api';
import GoogleSignInButton, { isGoogleSignInAvailable } from './GoogleSignInButton';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';

export default function AuthModal() {
  const { isAuthModalOpen, login } = useApp();
  const [isRegister, setIsRegister] = useState(false);
  // Google comes first. Empty boxes next to it made people press "Sign In" by mistake.
  const [usesPassword, setUsesPassword] = useState(!isGoogleSignInAvailable);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [slowWarning, setSlowWarning] = useState(false);
  // Password session waiting on the "connect Google" step
  const [pendingSession, setPendingSession] = useState(null);

  if (!isAuthModalOpen) return null;

  const authenticate = async (path, payload, onSuccess) => {
    setError('');
    setIsSubmitting(true);
    setSlowWarning(false);
    const slowTimer = setTimeout(() => setSlowWarning(true), 4000);

    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        onSuccess(data);
      } else {
        let errMessage = 'Authentication failed';
        if (typeof data.detail === 'string') {
          errMessage = data.detail;
          if (path === '/auth/login' && res.status === 400 && isGoogleSignInAvailable) {
            errMessage += '. If you joined with Google, go back and use the Google button.';
          }
        } else if (Array.isArray(data.detail)) {
          errMessage = data.detail.map(d => d.msg || d.message).join('. ');
        }
        setError(errMessage);
      }
    } catch (err) {
      console.error('Auth error:', err);
      setError(`Could not reach the MyMoney server at ${new URL(API_BASE).host}. Check your connection, or turn off your ad blocker for this site, then try again.`);
    } finally {
      clearTimeout(slowTimer);
      setIsSubmitting(false);
    }
  };

  const finishLogin = (session) => {
    setPendingSession(null);
    setPassword('');
    login(session.user, session.access_token, session.refresh_token);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    const payload = isRegister
      ? { name: name.trim(), email: normalizedEmail, password }
      : { email: normalizedEmail, password };

    authenticate(isRegister ? '/auth/register' : '/auth/login', payload, (session) => {
      if (isGoogleSignInAvailable && session.user.google_linked === false) {
        setPendingSession(session);
      } else {
        finishLogin(session);
      }
    });
  };

  const handleGoogleCredential = (credential) => {
    const payload = pendingSession
      ? { credential, expected_email: pendingSession.user.email }
      : { credential };
    authenticate('/auth/google', payload, finishLogin);
  };

  const handleGuestLogin = () => {
    login({ name: 'kv', email: 'kv@mymoney.local' }, 'guest_token_demo');
  };

  if (pendingSession) {
    return (
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
        <div role="dialog" aria-modal="true" aria-labelledby="connect-google-title" className="glass-modal max-w-md w-full p-6 sm:p-8 space-y-6 text-center">
          <div className="space-y-2">
            <h2 id="connect-google-title" className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Connect your Google account
            </h2>
            <p className="text-sm text-content-muted dark:text-slate-400">
              Next time, sign in to <span className="font-semibold">{pendingSession.user.email}</span> with
              Google. Your data stays the same and your password keeps working.
            </p>
          </div>

          {error && (
            <p role="alert" className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 rounded-xl text-xs text-rose-600 dark:text-rose-400 font-semibold">
              {error}
            </p>
          )}

          <GoogleSignInButton onCredential={handleGoogleCredential} disabled={isSubmitting} />

          <button
            type="button"
            onClick={() => finishLogin(pendingSession)}
            disabled={isSubmitting}
            className="w-full min-h-[44px] text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition"
          >
            Not now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="glass-modal max-w-md w-full rounded-2xl p-6 sm:p-8 max-h-full overflow-y-auto border border-slate-200 dark:border-night-line shadow-2xl space-y-6 bg-white dark:bg-night-raised">
        <div className="text-center space-y-2">
          <img src="/favicon.svg" alt="" className="w-14 h-14 mx-auto" />
          <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white tracking-tight">Welcome to MyMoney</h2>
          <p className="text-xs text-slate-400">Personal & Business Finance Management</p>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 rounded-xl text-xs text-rose-600 dark:text-rose-400 text-center font-semibold">
            {error}
          </div>
        )}

        {/* Hidden, not removed: Google draws its button once */}
        {isGoogleSignInAvailable && (
          <div className={usesPassword ? 'hidden' : 'space-y-3'}>
            <p className="text-center text-base font-medium text-slate-700 dark:text-slate-200">Log in with your Google account</p>
            <GoogleSignInButton onCredential={handleGoogleCredential} disabled={isSubmitting} />
            {isSubmitting && (
              <p role="status" className="flex items-center justify-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                <RefreshCw className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                {slowWarning ? 'Still logging you in. The first time can take a minute.' : 'Logging you in'}
              </p>
            )}
            <button
              type="button"
              onClick={() => { setUsesPassword(true); setError(''); }}
              disabled={isSubmitting}
              className="min-h-[44px] w-full rounded-xl text-sm font-medium text-slate-600 hover:underline disabled:opacity-60 dark:text-slate-300"
            >
              Use email and password
            </button>
          </div>
        )}

        {usesPassword && <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Full Name</label>
              <input
                type="text"
                required
                placeholder="kv"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-100 dark:bg-night-control border border-slate-200 dark:border-night-active rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">Email Address</label>
            <input
              type="email"
              required
              placeholder="user@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-slate-100 dark:bg-night-control border border-slate-200 dark:border-night-active rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-400">Password</label>
              <span className="text-[10px] text-slate-400">Min 4 chars</span>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={4}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-100 dark:bg-night-control border border-slate-200 dark:border-night-active rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2"
          >
            {isSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
            <span>
              {isSubmitting
                ? (isRegister ? 'Creating Account...' : 'Signing In...')
                : (isRegister ? 'Create Account' : 'Sign In')}
            </span>
          </button>

          {slowWarning && isSubmitting && (
            <p className="text-[11px] text-amber-500 text-center animate-pulse font-medium">
              Free backend is waking up (takes ~45s on cold start). Please wait...
            </p>
          )}
          {isGoogleSignInAvailable && (
            <button
              type="button"
              onClick={() => { setUsesPassword(false); setError(''); }}
              disabled={isSubmitting}
              className="min-h-[44px] w-full rounded-xl text-sm font-medium text-slate-600 hover:underline disabled:opacity-60 dark:text-slate-300"
            >
              Back to Google login
            </button>
          )}
        </form>}

        <button
          onClick={handleGuestLogin}
          className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-night-control dark:hover:bg-night-active text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl border border-slate-200 dark:border-night-active transition"
        >
          Continue as Guest
        </button>

        <div className="text-center">
          {usesPassword && (
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="text-xs text-emerald-600 hover:underline font-semibold"
            >
              {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Register"}
            </button>
          )}
          <a href="https://my-money-avv.vercel.app/privacy" target="_blank" rel="noreferrer" className="mx-auto mt-1 flex min-h-[44px] w-fit items-center px-3 text-xs text-content-muted hover:underline dark:text-slate-400">
            Privacy policy
          </a>
        </div>
      </div>
    </div>
  );
}
