import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { API_BASE, fetchWithAuth } from '../api';
import { askForPinAgain } from './AuthModal';
import { PinInput, PinSetup } from './PinInput';

// Set, change or remove the login PIN. An open session must prove itself first with the PIN or password.
export default function PinSettings() {
  const { user, isGuest, logout, showConfirm } = useApp();
  const [hasPin, setHasPin] = useState(null);
  // 'closed', 'prove' or 'choose'
  const [step, setStep] = useState('closed');
  const [current, setCurrent] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isGuest) return;
    fetchWithAuth(`${API_BASE}/auth/me`)
      .then(async (res) => { if (res.ok) setHasPin(Boolean((await res.json()).has_pin)); })
      .catch(() => {});
  }, [isGuest]);

  if (isGuest || hasPin === null) return null;

  const hasNoProof = !hasPin && user?.has_password === false;

  const open = () => {
    setStep('prove');
    setCurrent('');
    setMessage('');
    setError('');
  };

  const save = async (pin) => {
    try {
      const res = await fetchWithAuth(`${API_BASE}/auth/pin`, { method: 'POST', body: JSON.stringify({ pin, current }) });
      if (res.ok) return null;
      const { detail } = await res.json();
      setError(typeof detail === 'string' ? detail : 'That did not work. Try again.');
      setCurrent('');
      setStep('prove');
      return 'Try again.';
    } catch {
      return 'Could not reach the server. Try again in a moment.';
    }
  };

  const remove = async () => {
    if (!(await showConfirm('Remove your PIN? You will log in with your password or Google.', 'Remove PIN', 'Remove', true))) return;
    try {
      const res = await fetchWithAuth(`${API_BASE}/auth/pin`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      setHasPin(false);
      setStep('closed');
      setMessage('PIN removed.');
    } catch (err) {
      console.error('Error removing PIN:', err);
      setError('Could not remove it. Try again in a moment.');
    }
  };

  const loginAgain = () => {
    askForPinAgain();
    logout();
  };

  return (
    <section className="app-card space-y-4">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Login PIN</h3>
        <p className="mt-1 text-sm text-content-muted dark:text-slate-400">
          {hasPin ? 'You log in with your email and a 6-digit PIN.' : hasNoProof ? 'Log in with Google once more and you can set a 6-digit PIN.' : 'Log in with 6 digits instead of your password.'}
        </p>
      </div>
      {message && <p role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{message}</p>}
      {error && <p role="alert" className="text-sm font-medium text-rose-700 dark:text-rose-300">{error}</p>}

      {step === 'closed' && (
        <div className="flex gap-2">
          <button type="button" onClick={hasNoProof ? loginAgain : open} className="btn-primary">{hasPin ? 'Change PIN' : hasNoProof ? 'Log in again' : 'Set a PIN'}</button>
          {hasPin && <button type="button" onClick={remove} className="btn-secondary !text-sm">Remove</button>}
        </div>
      )}

      {step === 'prove' && (hasPin ? (
        <div className="max-w-sm space-y-3">
          <p className="text-center text-base text-slate-700 dark:text-slate-200">Enter your PIN now</p>
          <PinInput label="Your PIN now" value={current} onChange={(next) => { setCurrent(next); setError(''); }} onComplete={() => setStep('choose')} />
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (current) setStep('choose'); }} className="max-w-sm space-y-3">
          <div>
            <label htmlFor="pin-password" className="form-label">Your password</label>
            <input id="pin-password" type="password" autoFocus autoComplete="current-password" value={current} onChange={(e) => { setCurrent(e.target.value); setError(''); }} className="form-input" />
          </div>
          <button type="submit" className="btn-primary">Next</button>
        </form>
      ))}

      {step === 'choose' && (
        <div className="max-w-sm">
          <PinSetup onSave={save} onDone={() => { setHasPin(true); setStep('closed'); setMessage('Your PIN is set.'); }} />
        </div>
      )}
      {step !== 'closed' && <button type="button" onClick={() => { setStep('closed'); setError(''); }} className="min-h-[44px] text-sm font-medium text-slate-600 hover:underline dark:text-slate-300">Cancel</button>}
    </section>
  );
}
