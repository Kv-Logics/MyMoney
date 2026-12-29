import React from 'react';

// Trunk first, then branches from low to high: start, bend, tip, and how many leaves each carries (31 in all)
const BRANCHES = [
  { points: [[160, 200], [154, 130], [161, 34]], width: 9, leaves: 3, from: 0.72 },
  { points: [[158, 152], [108, 146], [44, 112]], width: 5, leaves: 6, from: 0.3 },
  { points: [[158, 140], [214, 134], [278, 98]], width: 5, leaves: 6, from: 0.3 },
  { points: [[157, 118], [116, 98], [80, 48]], width: 4, leaves: 5, from: 0.35 },
  { points: [[158, 106], [204, 88], [242, 40]], width: 4, leaves: 5, from: 0.35 },
  { points: [[158, 86], [136, 62], [122, 24]], width: 3, leaves: 3, from: 0.45 },
  { points: [[159, 78], [182, 56], [200, 18]], width: 3, leaves: 3, from: 0.45 }
];

const along = ([a, b, c], t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * (1 - t) * t * b[i] + t ** 2 * c[i]);

// Low leaves come first, so the tree fills upwards through the month
const SPOTS = BRANCHES.flatMap(({ points, leaves, from }) => Array.from({ length: leaves }, (_, i) => {
  const t = from + ((1 - from) * i) / (leaves - 1);
  const [x, y] = along(points, t);
  const [px, py] = along(points, t - 0.02);
  const heading = (Math.atan2(y - py, x - px) * 180) / Math.PI;
  const lean = i === leaves - 1 ? 0 : i % 2 ? 52 : -52;
  return { x, y, angle: heading + lean };
})).sort((a, b) => b.y - a.y);

const LEAF = 'M0 0C4-9 15-10 23 0C15 10 4 9 0 0Z';

// One leaf for each day of the month with something written down. Today's leaf is gold.
export default function MoneyTree({ trackedDays, daysInMonth }) {
  const today = trackedDays.length - 1;
  return (
    <svg viewBox="0 0 320 212" className="block w-full" aria-hidden="true">
      <path d="M0 212V200Q160 184 320 200V212Z" className="fill-forest-deep" />
      {BRANCHES.map(({ points: [a, b, c], width }) => (
        <path key={`${c}`} d={`M${a}Q${b} ${c}`} fill="none" strokeWidth={width} strokeLinecap="round" className="stroke-emerald-800" />
      ))}
      {SPOTS.slice(0, daysInMonth).map(({ x, y, angle }, i) => {
        const isGrown = trackedDays[i];
        if (!isGrown && i !== today) return <circle key={i} cx={x} cy={y} r={2.5} className={i < today ? 'fill-white/40' : 'fill-white/20'} />;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${angle}) scale(1.25)`}>
            <path
              d={LEAF}
              style={{ animationDelay: `${i * 25}ms` }}
              className={`leaf-grow ${i !== today ? 'fill-forest-mint' : isGrown ? 'fill-forest-amber' : 'fill-transparent stroke-forest-amber'}`}
              strokeWidth={i === today && !isGrown ? 1.75 : 0}
            />
          </g>
        );
      })}
    </svg>
  );
}
