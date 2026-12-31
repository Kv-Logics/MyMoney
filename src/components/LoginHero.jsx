import React from 'react';
import CategoryIcon from './CategoryIcon';

const DAY = [
  { title: 'Tea', category: 'Food', amount: 20 },
  { title: 'Bus', category: 'Travel', amount: 40 },
  { title: 'Lunch', category: 'Food', amount: 120 }
];

// The logo draws itself and its coin drops in. The coin hops while a login is on its way.
export function LoginLogo({ isBusy }) {
  return (
    <svg viewBox="150 100 212 256" className="h-20 w-20 overflow-visible lg:h-28 lg:w-28" aria-hidden="true">
      <path className="login-draw" pathLength="1" d="M181.1 322.1V208.6L256 276L330.9 208.6V322.1" fill="none" stroke="#ffffff" strokeWidth="46.2" strokeLinecap="round" strokeLinejoin="round" />
      <g className="login-coin">
        <circle className={isBusy ? 'coin-hop' : ''} cx="256" cy="196" r="28.7" fill="#ffc94d" />
      </g>
    </svg>
  );
}

// What the app does, shown once: a day's spending adds up
export function LoginDay() {
  return (
    <div className="w-full max-w-xs" aria-hidden="true">
      {DAY.map((item, i) => (
        <div key={item.title} className="login-row flex items-center gap-3 py-2" style={{ animationDelay: `${900 + i * 160}ms` }}>
          <CategoryIcon name={item.category} className="h-9 w-9" />
          <span className="flex-1 text-left text-base text-white">{item.title}</span>
          <span className="text-base tabular-nums text-white">₹{item.amount}</span>
        </div>
      ))}
      <div className="login-row mt-2 flex items-baseline justify-between border-t border-white/20 pt-3" style={{ animationDelay: '1400ms' }}>
        <span className="text-base text-white/80">Spent today</span>
        <span className="text-2xl font-semibold tabular-nums text-forest-amber">₹180</span>
      </div>
    </div>
  );
}
