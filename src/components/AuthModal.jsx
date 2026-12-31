import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { API_BASE } from '../api';
import GoogleSignInButton, { isGoogleSignInAvailable } from './GoogleSignInButton';
import { LoginDay, LoginLogo } from './LoginHero';
import { PIN_ACCEPTED, PinInput, PinSetup } from './PinInput';

// Emails that said "Not now" to a PIN on this device
const PIN_DECLINED = 'mymoney_pin_declined';
const declined = () => JSON.parse(localStorage.getItem(PIN_DECLINED) || '[]');
export const askForPinAgain = () => localStorage.removeItem(PIN_DECLINED);

const quiet = 'min-h-[44px] w-full rounded-xl text-sm font-medium text-slate-600 hover:underline disabled:opacity-60 dark:text-slate-300';
const main = 'btn-primary min-h-[48px] w-full !text-base disabled:opacity-60';

// First the email or Google, then whatever that account uses: 'pin', 'password', 'google' or 'new'.
// After logging in, 'setpin' offers a PIN and 'connect' offers Google.
const TITLES = {
  start: 'Log in or sign up',
  pin: 'Enter your PIN',
  password: 'Enter your password',
  google: 'This email uses Google',
  new: 'Create your account',
  setpin: 'Set a PIN for next time',
  connect: 'Connect your Google account'
};

export default function AuthModal() {
  const { isAuthModalOpen, login } = useApp();
  const [step, setStep] = useState('start');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pin, setPin] = useState('');
  const [pinState, setPinState] = useState('idle');
  // How else this person can log in when the PIN is forgotten
  const [hasPassword, setHasPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [slowWarning, setSlowWarning] = useState(false);
  // Logged in, waiting on 'setpin' or 'connect'
  const [session, setSession] = useState(null);

  if (!isAuthModalOpen) return null;

  const cleanEmail = email.trim().toLowerCase();

  // Resolves to { data } or { error, status }
  const post = async (path, payload, token) => {
    setError('');
    setIsSubmitting(true);
    setSlowWarning(false);
    const slowTimer = setTimeout(() => setSlowWarning(true), 4000);
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) return { data };
      const { detail } = data;
      return {
        status: res.status,
        error: typeof detail === 'string' ? detail : Array.isArray(detail) ? detail.map((d) => d.msg).join('. ') : 'That did not work. Try again.'
      };
    } catch (err) {
      console.error('Login error:', err);
      return { error: navigator.onLine ? 'The server did not answer. Try again in a moment.' : 'You are offline. Turn on the internet, then try again.' };
    } finally {
      clearTimeout(slowTimer);
      setIsSubmitting(false);
    }
  };

  const go = (next) => {
    setStep(next);
    setError('');
    setPin('');
    setPinState('idle');
    setPassword('');
  };

  const finish = (done) => {
    setSession(null);
    go('start');
    login(done.user, done.access_token, done.refresh_token);
  };

  // One offer at most, so logging in stays quick
  const loggedIn = (done, usedGoogle = false) => {
    if (!done.user.has_pin && !declined().includes(done.user.email)) {
      setSession(done);
      go('setpin');
    } else if (!usedGoogle && !done.user.has_pin && isGoogleSignInAvailable && done.user.google_linked === false) {
      setSession(done);
      go('connect');
    } else {
      finish(done);
    }
  };

  const submitEmail = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) return setError('Enter your email, like you@example.com.');
    const reply = await post('/auth/login-method', { email: cleanEmail });
    // A server that does not know about PINs yet
    if (reply.status === 404) return go('password');
    if (reply.error) return setError(reply.error);
    setHasPassword(Boolean(reply.data.has_password));
    return go(reply.data.method);
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    const isNew = step === 'new';
    if (isNew && !name.trim()) return setError('Enter your name.');
    if (password.length < 4) return setError(isNew ? 'Use at least 4 characters for the password.' : 'Enter your password.');
    const reply = await post(isNew ? '/auth/register' : '/auth/login', { ...(isNew ? { name: name.trim() } : {}), email: cleanEmail, password });
    return reply.error ? setError(reply.error) : loggedIn(reply.data);
  };

  const submitPin = async (value) => {
    setPinState('busy');
    const reply = await post('/auth/pin-login', { email: cleanEmail, pin: value });
    if (reply.error) {
      setPinState('wrong');
      return setError(reply.error);
    }
    setPinState('right');
    return setTimeout(() => finish(reply.data), PIN_ACCEPTED);
  };

  const handleGoogle = async (credential) => {
    const reply = await post('/auth/google', session ? { credential, expected_email: session.user.email } : { credential });
    if (reply.error) return setError(reply.error);
    return session ? finish(reply.data) : loggedIn(reply.data, true);
  };

  const savePin = async (value) => {
    const reply = await post('/auth/pin', { pin: value }, session.access_token);
    return reply.error;
  };

  const skipPin = () => {
    localStorage.setItem(PIN_DECLINED, JSON.stringify([...new Set([...declined(), session.user.email])]));
    finish(session);
  };

  const showsGoogle = isGoogleSignInAvailable && ['start', 'google', 'connect'].includes(step);
  const canGoBack = ['pin', 'password', 'google', 'new'].includes(step);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="login-title" className="login fixed inset-0 z-50 overflow-y-auto bg-forest">
      <div className="flex min-h-full flex-col lg:flex-row">
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-8 pt-[max(2rem,env(safe-area-inset-top))] text-center text-white">
          <LoginLogo isBusy={isSubmitting} />
          <h1 className="login-title text-3xl font-semibold tracking-tight lg:text-5xl">MyMoney</h1>
          <div className={`login-day w-full justify-center lg:flex ${step === 'start' ? 'flex' : 'hidden'}`}>
            <LoginDay />
          </div>
        </div>

        <div className="login-panel flex flex-col justify-center rounded-t-[28px] bg-white px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 dark:bg-night-raised lg:w-[480px] lg:rounded-none lg:px-14">
          <div className="mx-auto w-full max-w-sm space-y-4">
            <div key={step} className="page-enter relative px-10 text-center">
              {canGoBack && (
                <button type="button" onClick={() => go('start')} disabled={isSubmitting} aria-label="Back to the email" className="icon-btn absolute -left-2 -top-2 !h-11 !w-11">
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <h2 id="login-title" className="text-xl font-semibold text-slate-900 dark:text-white">{TITLES[step]}</h2>
              {canGoBack && <p className="mt-1 break-all text-sm text-slate-600 dark:text-slate-300">{cleanEmail}</p>}
              {step === 'setpin' && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Quicker than typing a password</p>}
            </div>

            {error && step !== 'setpin' && (
              <p key={error} role="alert" className="login-nudge rounded-xl bg-rose-50 p-3 text-center text-sm font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            )}

            {/* Hidden, not removed: Google draws its button once */}
            {isGoogleSignInAvailable && (
              <div className={showsGoogle ? 'page-enter' : 'hidden'}>
                <GoogleSignInButton onCredential={handleGoogle} disabled={isSubmitting} />
              </div>
            )}

            {step === 'start' && (
              <form onSubmit={submitEmail} noValidate className="space-y-3">
                {isGoogleSignInAvailable && (
                  <p className="flex items-center gap-3 text-sm text-slate-500 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200 dark:text-slate-400 dark:before:bg-night-active dark:after:bg-night-active">or</p>
                )}
                <div>
                  <label htmlFor="login-email" className="form-label">Email</label>
                  <input
                    id="login-email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" placeholder="you@example.com"
                    value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} className="form-input min-h-[48px]"
                  />
                </div>
                <button type="submit" disabled={isSubmitting} className={main}>Next</button>
              </form>
            )}

            {step === 'pin' && (
              <div className="page-enter space-y-3">
                <PinInput label="Your PIN" value={pin} state={pinState} onComplete={submitPin} onChange={(next, isReset) => { setPin(next); setPinState('idle'); if (!isReset) setError(''); }} />
                <button type="button" onClick={() => go(hasPassword ? 'password' : 'google')} disabled={isSubmitting} className={quiet}>
                  {hasPassword ? 'Forgot PIN? Use your password' : 'Forgot PIN? Use Google'}
                </button>
              </div>
            )}

            {(step === 'password' || step === 'new') && (
              <form onSubmit={submitPassword} noValidate className="page-enter space-y-4">
                {/* Lets password managers match the password to the account */}
                <input type="email" autoComplete="username" value={cleanEmail} readOnly tabIndex={-1} aria-hidden="true" className="hidden" />
                {step === 'new' && (
                  <div>
                    <label htmlFor="login-name" className="form-label">Your name</label>
                    <input id="login-name" type="text" autoFocus autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} className="form-input min-h-[48px]" />
                  </div>
                )}
                <div>
                  <label htmlFor="login-password" className="form-label">Password{step === 'new' ? ', at least 4 characters' : ''}</label>
                  <div className="relative">
                    <input
                      id="login-password" type={showPassword ? 'text' : 'password'} autoFocus={step === 'password'}
                      autoComplete={step === 'new' ? 'new-password' : 'current-password'}
                      value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} className="form-input min-h-[48px] !pr-12"
                    />
                    <button
                      type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 dark:text-slate-400"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={isSubmitting} className={main}>{step === 'new' ? 'Create account' : 'Log in'}</button>
              </form>
            )}

            {step === 'setpin' && (
              <div className="page-enter space-y-3">
                <PinSetup onSave={savePin} onDone={() => finish({ ...session, user: { ...session.user, has_pin: true } })} />
                <button type="button" onClick={skipPin} disabled={isSubmitting} className={quiet}>Not now</button>
              </div>
            )}

            {step === 'connect' && (
              <button type="button" onClick={() => finish(session)} disabled={isSubmitting} className={quiet}>Not now</button>
            )}

            {isSubmitting && (
              <p role="status" className="animate-fade-in text-center text-sm text-slate-700 dark:text-slate-200">
                {slowWarning ? 'Still going. The server was asleep, so this can take a minute.' : step === 'pin' ? 'Checking your PIN' : 'One moment'}
              </p>
            )}

            {step === 'start' && (
              <div className="flex items-center justify-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                <button type="button" onClick={() => login({ name: 'kv', email: 'kv@mymoney.local' }, 'guest_token_demo')} className="min-h-[44px] px-3 hover:underline">Look around first</button>
                <a href="https://my-money-avv.vercel.app/privacy" target="_blank" rel="noreferrer" className="flex min-h-[44px] items-center px-3 hover:underline">Privacy policy</a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
