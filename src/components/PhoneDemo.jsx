import React, { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

// Real app screens with made-up records, 360 x 740. home.webp is the whole home page, so it can scroll.
const SCREEN = { width: 360, height: 740 };
const HOME_HEIGHT = 1255;
const PIE = 585;

const SCENES = [
  { title: 'Your month in one number', text: 'Open the app and see what you have spent so far.' },
  { title: 'Add an expense in seconds', text: 'Tap something you buy often and it fills itself in.' },
  { title: 'Look back at any day', text: 'Tap a bar to see what you spent and when.' },
  { title: 'See where money goes', text: 'Tap a category to open every expense behind it.' }
];

// One step of the film: how far the home page is scrolled, what lies on top, where the finger taps
const FRAMES = [
  { scene: 0, y: 0, ms: 2800 },
  { scene: 0, y: 0, tap: [180, 708], ms: 700 },
  { scene: 1, y: 0, sheet: 'add', ms: 1300 },
  { scene: 1, y: 0, sheet: 'add', tap: [80, 419], ms: 700 },
  { scene: 1, y: 0, sheet: 'filled', ms: 1700 },
  { scene: 1, y: 0, sheet: 'filled', tap: [180, 698], ms: 700 },
  { scene: 2, y: 0, ms: 1500 },
  { scene: 2, y: 0, tap: [180, 263], ms: 700 },
  { scene: 2, y: 0, over: 'day', ms: 2600 },
  { scene: 2, y: 0, ms: 400 },
  { scene: 3, y: PIE, ms: 1800 },
  { scene: 3, y: PIE, tap: [180, 470], ms: 700 },
  { scene: 3, y: PIE, over: 'food', ms: 3000 }
];
// Where each scene starts when it plays, and the frame that shows it best when it stands still
const STARTS = SCENES.map((_, scene) => FRAMES.findIndex((f) => f.scene === scene));
const STILLS = [0, 4, 8, 12];

const src = (name) => `/download/${name}.webp`;
const fade = (isOn) => `absolute inset-x-0 top-0 w-full transition-opacity duration-300 ${isOn ? 'opacity-100' : 'opacity-0'}`;

export function PhoneFrame({ children, className = '', isSmall = false }) {
  return (
    <div className={`bg-slate-950 shadow-2xl ring-1 ring-white/20 ${isSmall ? 'rounded-[1.4rem] p-1.5 sm:rounded-[2.25rem] sm:p-2' : 'rounded-[2.75rem] p-2.5'} ${className}`}>
      <div className={`relative overflow-hidden bg-slate-50 ${isSmall ? 'rounded-[1.05rem] sm:rounded-[1.75rem]' : 'rounded-[2.2rem]'}`} style={{ aspectRatio: `${SCREEN.width} / ${SCREEN.height}` }}>
        {children}
      </div>
    </div>
  );
}

export default function PhoneDemo() {
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const frame = FRAMES[index];

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setTimeout(() => setIndex((index + 1) % FRAMES.length), frame.ms);
    return () => clearTimeout(timer);
  }, [index, isPlaying, frame.ms]);

  const openScene = (scene) => setIndex((isPlaying ? STARTS : STILLS)[scene]);

  return (
    <div className="grid items-center gap-8 sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)] sm:gap-10">
      <PhoneFrame className="mx-auto w-full max-w-[280px] sm:max-w-[300px]">
        <div role="img" aria-label={`MyMoney app: ${SCENES[frame.scene].title}`}>
          <img
            src={src('home')} alt="" width="540" height="1882"
            className="absolute inset-x-0 top-0 h-auto w-full max-w-none transition-transform duration-1000 ease-in-out"
            style={{ transform: `translateY(-${(frame.y / HOME_HEIGHT) * 100}%)` }}
          />
          <img src={src('day')} alt="" className={fade(frame.over === 'day')} />
          <img src={src('food')} alt="" className={fade(frame.over === 'food')} />
          <img src={src('bar')} alt="" className="absolute inset-x-0 bottom-0 w-full" />
          <div className={`absolute inset-0 bg-slate-900/50 transition-opacity duration-300 ${frame.sheet ? 'opacity-100' : 'opacity-0'}`} />
          <div
            className={`absolute inset-0 transition-transform duration-500 ease-out ${frame.sheet ? 'translate-y-0' : 'translate-y-full'}`}
            style={{ clipPath: 'inset(8.2% 0 0 0 round 1rem 1rem 0 0)' }}
          >
            <img src={src('add')} alt="" className="absolute inset-0 h-full w-full" />
            <img src={src('filled')} alt="" className={`absolute inset-0 h-full w-full transition-opacity duration-200 ${frame.sheet === 'filled' ? 'opacity-100' : 'opacity-0'}`} />
          </div>
          {frame.tap && (
            <span
              key={index}
              className="demo-tap absolute -ml-5 -mt-5 h-10 w-10 rounded-full border-2 border-white bg-slate-900/40"
              style={{ left: `${(frame.tap[0] / SCREEN.width) * 100}%`, top: `${(frame.tap[1] / SCREEN.height) * 100}%` }}
            />
          )}
        </div>
      </PhoneFrame>

      <div>
        <ol className="space-y-1">
          {SCENES.map((scene, i) => {
            const isOn = i === frame.scene;
            return (
              <li key={scene.title}>
                <button
                  type="button"
                  onClick={() => openScene(i)}
                  aria-current={isOn ? 'step' : undefined}
                  className={`w-full rounded-2xl px-4 py-3 text-left transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest-mint ${isOn ? 'bg-white/10' : 'hover:bg-white/5'}`}
                >
                  <span className={`block text-base font-semibold ${isOn ? 'text-white' : 'text-white/75'}`}>{scene.title}</span>
                  <span className={`mt-0.5 block text-sm ${isOn ? 'text-white/85' : 'text-white/65'}`}>{scene.text}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          className="ml-1 mt-2 inline-flex min-h-[48px] items-center gap-2 rounded-xl px-3 text-sm font-medium text-white/85 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest-mint"
        >
          {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          {isPlaying ? 'Pause' : 'Play'}
        </button>
      </div>
    </div>
  );
}
