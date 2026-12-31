import React, { useEffect, useId, useRef, useState } from 'react';

export const PIN_LENGTH = 4;
const GROUP = 2;
// Time to see the last digit land, a wrong PIN, and the bar become the logo. Shared with index.css.
const LANDING = 350;
const WRONG_STAYS = 600;
export const PIN_ACCEPTED = 1250;

// Same rule as is_easy_pin on the server
export const isEasyPin = (pin) => '01234567890'.includes(pin) || '09876543210'.includes(pin)
  || [1, 2].some((size) => pin === pin.slice(0, size).repeat(PIN_LENGTH / size));

// Two pairs over one real input. A digit pops in, then becomes a dot, and a full group
// turns green. While the PIN is checked the groups close up and the coin between them hops.
// The right PIN folds the bar into the logo's M. `state` is idle, busy, wrong or right.
export function PinInput({ label, value, onChange, onComplete, state = 'idle' }) {
  const id = useId();
  const input = useRef(null);
  const [isFocused, setIsFocused] = useState(false);
  const isLocked = state === 'busy' || state === 'right';

  // Typing again straight after a wrong PIN
  useEffect(() => { if (!isLocked) input.current?.focus({ preventScroll: true }); }, [isLocked]);

  // A wrong PIN stays long enough to see, then the boxes empty themselves
  useEffect(() => {
    if (state !== 'wrong' || !value) return undefined;
    const timer = setTimeout(() => onChange('', true), WRONG_STAYS);
    return () => clearTimeout(timer);
  }, [state]);

  const change = (e) => {
    const next = e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH);
    if (isLocked || next === value) return;
    onChange(next);
    if (next.length === PIN_LENGTH) setTimeout(() => onComplete(next), LANDING);
  };

  const group = (from) => (
    <div className={`pin-group relative flex h-14 flex-1 rounded-full ${value.length >= from + GROUP ? 'pin-full' : ''}`}>
      {isFocused && !isLocked && value.length >= from && value.length < from + GROUP && (
        <span className="pin-next absolute inset-y-1.5 left-0 flex w-1/2 items-center justify-center" style={{ transform: `translateX(${(value.length - from) * 100}%)` }}>
          <span className="pin-knob flex h-11 w-11 items-center justify-center rounded-full"><span className="pin-caret h-5 w-0.5 rounded-full" /></span>
        </span>
      )}
      {Array.from({ length: GROUP }, (_, i) => (
        <span key={i} className="relative flex flex-1 items-center justify-center text-2xl font-semibold tabular-nums">
          {value[from + i] ? (
            <>
              <span className="pin-digit absolute">{value[from + i]}</span>
              <span className="pin-dot h-3 w-3 rounded-full bg-current" />
            </>
          ) : value.length !== from + i && <span className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />}
        </span>
      ))}
    </div>
  );

  return (
    <div className={`pin pin-${state} relative mx-auto flex h-28 w-full max-w-[320px] items-center`}>
      <label htmlFor={id} className="sr-only">{label}, {PIN_LENGTH} digits</label>
      <input
        ref={input} id={id} type="password" inputMode="numeric" autoComplete="one-time-code" maxLength={PIN_LENGTH}
        value={value} onChange={change} readOnly={isLocked}
        onFocus={() => setIsFocused(true)} onBlur={() => setIsFocused(false)}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer text-base opacity-0"
      />
      {state === 'right' ? (
        // Starts as the closed bar. Half lines are 130 long; the M is the logo at about half size.
        <svg viewBox="0 0 320 112" className="w-full overflow-visible" fill="none" strokeLinecap="round" aria-hidden="true">
          <g className="pin-fold">
            <path className="pin-half pin-half-left" pathLength="1" d="M160 56H30" />
            <path className="pin-half pin-half-right" pathLength="1" d="M160 56H290" />
          </g>
          <path className="pin-leg" pathLength="1" d="M122 38V95" />
          <path className="pin-leg" pathLength="1" d="M198 38V95" />
          <circle className="pin-land" cx="160" cy="31" r="14.5" fill="#ffc94d" />
        </svg>
      ) : (
        <div className="pin-bar flex w-full items-center" aria-hidden="true">
          {group(0)}
          <span className="relative z-[1] flex w-7 shrink-0 items-center justify-center"><span className="pin-coin h-3 w-3 rounded-full" /></span>
          {group(GROUP)}
        </div>
      )}
    </div>
  );
}

// Choose a PIN, then enter it again. `onSave` resolves to an error to show, or nothing when saved.
export function PinSetup({ onSave, onDone }) {
  const [first, setFirst] = useState('');
  const [value, setValue] = useState('');
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');

  const startAgain = (message) => {
    setState('wrong');
    setError(message);
  };

  const complete = async (pin) => {
    if (!first) {
      if (isEasyPin(pin)) return startAgain('That PIN is too easy to guess. Pick another one.');
      setFirst(pin);
      setValue('');
      return undefined;
    }
    if (pin !== first) return startAgain('The two PINs were different. Pick your PIN again.');
    setState('busy');
    const problem = await onSave(pin);
    if (problem) return startAgain(problem);
    setState('right');
    setTimeout(onDone, PIN_ACCEPTED);
    return undefined;
  };

  return (
    <div className="space-y-3">
      <p key={first ? 'text-again' : 'text-choose'} className="animate-fade-in text-center text-base text-slate-700 dark:text-slate-200" aria-live="polite">
        {state === 'right' ? 'Your PIN is set' : first ? 'Enter it once more' : `Choose ${PIN_LENGTH} digits`}
      </p>
      {/* A new set of boxes for each round, so the digits animate again */}
      <PinInput
        key={first ? 'again' : 'choose'} label={first ? 'Enter your PIN once more' : 'Choose a PIN'}
        value={value} state={state} onComplete={complete}
        onChange={(next, isReset) => {
          setValue(next);
          setState('idle');
          // The message stays while the boxes empty
          if (isReset) setFirst('');
          else setError('');
        }}
      />
      {error && <p role="alert" className="text-center text-sm font-medium text-rose-700 dark:text-rose-300">{error}</p>}
    </div>
  );
}
