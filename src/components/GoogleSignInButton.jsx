import React, { useEffect, useRef, useState } from 'react';
import { isNativeApp } from '../api';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
const GIS_SRC = 'https://accounts.google.com/gsi/client';

// Google blocks its sign-in page inside app WebViews, so the Android app needs a native flow.
export const isGoogleSignInAvailable = Boolean(CLIENT_ID) && !isNativeApp;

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

export default function GoogleSignInButton({ onCredential, disabled = false }) {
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
