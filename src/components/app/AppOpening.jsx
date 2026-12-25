import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';

// Picks up from Android's own opening screen: same green, same logo, same place.
export default function AppOpening() {
  const { appState, appError, retryConnection } = useApp();
  const [isSlow, setIsSlow] = useState(false);
  const isWaiting = appState === 'INITIALIZING' && !appError;

  useEffect(() => {
    setIsSlow(false);
    if (!isWaiting) return undefined;
    const timer = setTimeout(() => setIsSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [isWaiting]);

  if (appState === 'READY') return null;

  return (
    <div className="fixed inset-0 z-[100] bg-forest text-white">
      <img src="/favicon.svg" alt="" className="absolute left-1/2 top-1/2 w-24 h-24 -translate-x-1/2 -translate-y-1/2" />
      <div className="absolute inset-x-6 top-1/2 mt-20 flex flex-col items-center text-center" role="status">
        {isWaiting ? (
          <>
            <span className="opening-track" aria-hidden="true"><span /></span>
            <p className="mt-5 text-base">Opening your money</p>
            {isSlow && (
              <p className="mt-1 max-w-xs text-sm text-white/75 animate-fade-in">
                The server was asleep and is starting. This can take up to a minute.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-xl font-semibold">Could not connect</p>
            <p className="mt-2 max-w-xs text-sm text-white/75">
              {navigator.onLine
                ? 'The server did not answer. Your records are safe. Try again in a moment.'
                : 'Your phone is offline. Turn on the internet, then try again.'}
            </p>
            <button
              type="button"
              onClick={retryConnection}
              className="mt-6 min-h-[56px] w-full max-w-xs rounded-xl bg-white text-base font-semibold text-forest active:opacity-80"
            >
              Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
}
