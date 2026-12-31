import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { hideSplash, logoOffset } from '../../native/capacitor';

// One hop of the coin, landing at LANDS_AT. Keep in step with coin-hop in index.css.
const HOP = 700;
const LANDS_AT = 420;
const LIFT = 420;

// Picks up from Android's own opening screen: same green, same logo, same size and place.
// The coin hops until the records are in, then the green lifts away from the home screen.
export default function AppOpening({ onCoverChange }) {
  const { appState, appError, retryConnection } = useApp();
  // 'still' while Android's screen fades, 'hopping', 'lifting', then 'gone'
  const [phase, setPhase] = useState('still');
  const [offset, setOffset] = useState(0);
  const [isLong, setIsLong] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const hopStart = useRef(0);
  const isReady = appState === 'READY';
  const isWaiting = appState === 'INITIALIZING' && !appError;
  const isCovering = phase === 'still' || phase === 'hopping';

  useEffect(() => {
    let isMounted = true;
    (async () => {
      const y = await logoOffset();
      if (isMounted) setOffset(y);
      await hideSplash();
      if (!isMounted) return;
      hopStart.current = performance.now();
      setPhase('hopping');
    })();
    return () => { isMounted = false; };
  }, []);

  // Logging in can need the opening screen again
  useEffect(() => {
    if (isReady || isCovering) return;
    hopStart.current = performance.now();
    setPhase('hopping');
  }, [isReady, isCovering]);

  // Leave as the coin lands, never in mid-air
  useEffect(() => {
    if (!isReady || phase !== 'hopping') return undefined;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wait = isStill ? 0 : Math.max(0, LANDS_AT - ((performance.now() - hopStart.current) % HOP));
    const timer = setTimeout(() => setPhase('lifting'), wait);
    return () => clearTimeout(timer);
  }, [isReady, phase]);

  useEffect(() => {
    if (phase !== 'lifting') return undefined;
    const timer = setTimeout(() => setPhase('gone'), LIFT);
    return () => clearTimeout(timer);
  }, [phase]);

  // Holds the home screen's own animations until they can be seen
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('is-opening', isCovering);
    onCoverChange(isCovering);
    return () => document.documentElement.classList.remove('is-opening');
  }, [isCovering, onCoverChange]);

  useEffect(() => {
    setIsLong(false);
    setIsSlow(false);
    if (!isWaiting) return undefined;
    const long = setTimeout(() => setIsLong(true), 1200);
    const slow = setTimeout(() => setIsSlow(true), 4000);
    return () => {
      clearTimeout(long);
      clearTimeout(slow);
    };
  }, [isWaiting]);

  if (phase === 'gone') return null;

  return (
    <div className={`opening fixed inset-0 z-[100] bg-forest text-white ${phase === 'lifting' ? 'opening-lift' : ''}`}>
      {/* Drawn on the same 288 grid as Android's splash_icon */}
      <svg
        viewBox="0 0 512 512"
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 -ml-36 -mt-36 h-72 w-72"
        style={{ transform: `translateY(${offset}px)` }}
      >
        <path d="M181.1 322.1V208.6L256 276L330.9 208.6V322.1" fill="none" stroke="#ffffff" strokeWidth="46.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle className={phase === 'hopping' && !appError ? 'coin-hop' : ''} cx="256" cy="196" r="28.7" fill="#ffc94d" />
      </svg>
      <div className="absolute inset-x-6 top-1/2 mt-20 flex flex-col items-center text-center" role="status">
        {isReady ? null : isWaiting ? (
          <>
            {isLong && <p className="text-base animate-fade-in">Opening your money</p>}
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
