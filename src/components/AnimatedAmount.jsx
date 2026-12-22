import React, { useEffect, useState } from 'react';

const DURATION = 700;
// Last value shown per figure, so returning to a screen doesn't replay the count.
const lastShown = new Map();

export default function AnimatedAmount({ id, value, prefix = '' }) {
  const [shown, setShown] = useState(() => lastShown.get(id) ?? 0);

  useEffect(() => {
    const from = lastShown.get(id) ?? 0;
    lastShown.set(id, value);
    if (from === value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(value);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / DURATION));
      setShown(t === 1 ? value : Math.round(from + (value - from) * (1 - (1 - t) ** 4)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Frames pause while the app is in the background; always land on the real figure.
    const settle = setTimeout(() => setShown(value), DURATION + 100);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [id, value]);

  return <>{shown < 0 ? '-' : ''}{prefix}{Math.abs(shown).toLocaleString()}</>;
}
