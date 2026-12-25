import { useRef } from 'react';

const MIN_DISTANCE = 48;

// Sideways swipes only, so scrolling the page up and down never changes the week or month
export function useSwipe({ onBack, onForward }) {
  const start = useRef(null);
  return {
    onTouchStart: ({ touches }) => { start.current = touches.length === 1 ? touches[0] : null; },
    onTouchEnd: ({ changedTouches }) => {
      if (!start.current) return;
      const x = changedTouches[0].clientX - start.current.clientX;
      const y = changedTouches[0].clientY - start.current.clientY;
      start.current = null;
      if (Math.abs(x) < MIN_DISTANCE || Math.abs(x) < Math.abs(y) * 1.5) return;
      if (x > 0) onBack();
      else onForward();
    }
  };
}
