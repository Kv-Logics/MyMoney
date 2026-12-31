import React, { useEffect, useRef, useState } from 'react';
import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from '../api';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
const GIS_SRC = 'https://accounts.google.com/gsi/client';

export const isGoogleSignInAvailable = Boolean(CLIENT_ID);
const NativeSignIn = registerPlugin('GoogleSignIn');

let scriptPromise = null;
let activeHandler = null;

function loadGoogleScript() {
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.onload = () => {
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: ({ credential }) => activeHandler?.(credential)
        });
        resolve();
      };
      script.onerror = () => {
        script.remove();
        scriptPromise = null;
        reject(new Error('Google sign-in script failed to load'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export default function GoogleSignInButton(props) {
  return isNativeApp ? <NativeButton {...props} /> : <WebButton {...props} />;
}

// Google blocks its web button inside apps, so the Android app opens the phone's own account picker.
function NativeButton({ onCredential, disabled }) {
  const [isOpen, setIsOpen] = useState(false);
  // Google also says "cancelled" when it refuses the login, so that is never hidden
  const [problem, setProblem] = useState(null);

  const signIn = async () => {
    setIsOpen(true);
    setProblem(null);
    try {
      const { credential } = await NativeSignIn.signIn({ clientId: CLIENT_ID });
      onCredential(credential);
    } catch (err) {
      setProblem({ isCancelled: err.code === 'CANCELLED', reason: err.message });
    } finally {
      setIsOpen(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={signIn}
        disabled={disabled || isOpen}
        className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-border bg-white text-base font-medium text-slate-900 active:bg-slate-100 disabled:opacity-60"
      >
        <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        Continue with Google
      </button>
      {problem && (
        <div role="alert" className="space-y-1 text-center text-sm text-slate-700 dark:text-slate-200">
          <p>
            {problem.isCancelled
              ? 'Google login closed before it finished. Try again.'
              : 'Google login did not work. Check that a Google account is added to this phone and that Google Play services is up to date.'}
          </p>
          {problem.reason && <p className="break-words text-xs text-content-muted dark:text-slate-400">Reason: {problem.reason}</p>}
        </div>
      )}
    </div>
  );
}

function WebButton({ onCredential, disabled = false }) {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    activeHandler = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        const container = containerRef.current;
        if (cancelled || !container) return;
        window.google.accounts.id.renderButton(container, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          width: Math.min(400, container.offsetWidth)
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; };
  }, []);

  if (failed) {
    return (
      <p className="text-xs text-content-muted dark:text-slate-400 text-center">
        Google sign-in could not load. Check your connection or ad blocker.
      </p>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-busy={disabled}
      style={{ colorScheme: 'light' }}
      className={`flex justify-center min-h-[44px] ${disabled ? 'pointer-events-none opacity-60' : ''}`}
    />
  );
}
