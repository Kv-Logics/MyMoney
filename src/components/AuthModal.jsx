import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { API_BASE } from '../api';
import GoogleSignInButton, { isGoogleSignInAvailable } from './GoogleSignInButton';
import { LoginDay, LoginLogo } from './LoginHero';
import { Eye, EyeOff } from 'lucide-react';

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

  const quiet = 'min-h-[44px] w-full rounded-xl text-sm font-medium text-slate-600 hover:underline disabled:opacity-60 dark:text-slate-300';
  const swap = (toPassword) => { setUsesPassword(toPassword); setError(''); };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="login-title" className="login fixed inset-0 z-50 overflow-y-auto bg-forest">
      <div className="flex min-h-full flex-col lg:flex-row">
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-8 pt-[max(2rem,env(safe-area-inset-top))] text-center text-white">
          <LoginLogo isBusy={isSubmitting} />
          <h1 id="login-title" className="login-title text-3xl font-semibold tracking-tight lg:text-5xl">MyMoney</h1>
          <div className={`login-day w-full justify-center lg:flex ${usesPassword ? 'hidden' : 'flex'}`}>
            <LoginDay />
          </div>
        </div>

        <div className="login-panel flex flex-col justify-center rounded-t-[28px] bg-white px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8 dark:bg-night-raised lg:w-[480px] lg:rounded-none lg:px-14">
          <div className="mx-auto w-full max-w-sm space-y-4">
            <h2 className="text-center text-xl font-semibold text-slate-900 dark:text-white">
              {!usesPassword ? "Log in with your Google account" : isRegister ? 'Create your account' : 'Log in with your email'}
            </h2>

            {error && (
              <p key={error} role="alert" className="login-nudge rounded-xl bg-rose-50 p-3 text-center text-sm font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            )}

            {/* Hidden, not removed: Google draws its button once */}
            {isGoogleSignInAvailable && (
              <div className={usesPassword ? 'hidden' : 'page-enter space-y-2'}>
                <GoogleSignInButton onCredential={handleGoogleCredential} disabled={isSubmitting} />
                <button type="button" onClick={() => swap(true)} disabled={isSubmitting} className={quiet}>
                  Use email and password
                </button>
              </div>
            )}

            {usesPassword && (
              <form onSubmit={handleSubmit} className="page-enter space-y-4">
                {isRegister && (
                  <div>
                    <label htmlFor="login-name" className="form-label">Your name</label>
                    <input id="login-name" type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="form-input" />
                  </div>
                )}
                <div>
                  <label htmlFor="login-email" className="form-label">Email</label>
                  <input id="login-email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="form-input" />
                </div>
                <div>
                  <label htmlFor="login-password" className="form-label">Password{isRegister ? ', at least 4 characters' : ''}</label>
                  <div className="relative">
                    <input
                      id="login-password" type={showPassword ? 'text' : 'password'} required minLength={4}
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                      value={password} onChange={(e) => setPassword(e.target.value)} className="form-input !pr-12"
                    />
                    <button
                      type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 dark:text-slate-400"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={isSubmitting} className="btn-primary min-h-[48px] w-full !text-base disabled:opacity-60">
                  {isRegister ? 'Create account' : 'Log in'}
                </button>
                <div>
                  <button type="button" onClick={() => { setIsRegister(!isRegister); setError(''); }} disabled={isSubmitting} className={quiet}>
                    {isRegister ? 'I already have an account' : 'Create a new account'}
                  </button>
                  {isGoogleSignInAvailable && (
                    <button type="button" onClick={() => swap(false)} disabled={isSubmitting} className={quiet}>Back to Google login</button>
                  )}
                </div>
              </form>
            )}

            {isSubmitting && (
              <p role="status" className="animate-fade-in text-center text-sm text-slate-700 dark:text-slate-200">
                {slowWarning ? 'Still going. The server was asleep, so this can take a minute.' : isRegister && usesPassword ? 'Creating your account' : 'Logging you in'}
              </p>
            )}

            <div className="flex items-center justify-center gap-2 border-t border-slate-100 pt-2 text-sm text-slate-600 dark:border-night-line dark:text-slate-300">
              <button type="button" onClick={handleGuestLogin} className="min-h-[44px] px-3 hover:underline">Look around first</button>
              <a href="https://my-money-avv.vercel.app/privacy" target="_blank" rel="noreferrer" className="flex min-h-[44px] items-center px-3 hover:underline">Privacy policy</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
