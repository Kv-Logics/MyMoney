import React, { useState } from 'react';
import { Bell } from 'lucide-react';
import { sayTime, turnOffReminder, turnOnReminder, useReminder } from '../../native/reminder';

const BLOCKED = 'Notifications are turned off for MyMoney. Allow them in your phone settings, then try again.';

export default function ReminderSettings() {
  const { isOn, time } = useReminder();
  const [error, setError] = useState('');

  const run = async (action) => {
    setError('');
    try {
      if ((await action()) === false) setError(BLOCKED);
    } catch (err) {
      console.error('Reminder failed:', err);
      setError('Could not set the reminder. Try again.');
    }
  };

  return (
    <section className="app-card">
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        onClick={() => run(() => (isOn ? turnOffReminder() : turnOnReminder(time)))}
        className="flex min-h-[48px] w-full items-center gap-3 text-left"
      >
        <Bell className="h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-slate-900 dark:text-white">Daily reminder</span>
          <span className="block text-sm text-content-muted dark:text-slate-400">
            {isOn ? `Every day at about ${sayTime(time)}` : 'Your phone asks what you spent today'}
          </span>
        </span>
        <Switch isOn={isOn} />
      </button>
      {isOn && (
        <div className="mt-3">
          <label htmlFor="reminder-time" className="form-label">Time</label>
          <input
            id="reminder-time"
            type="time"
            value={time}
            onChange={(e) => e.target.value && run(() => turnOnReminder(e.target.value))}
            className="form-input min-h-[48px] tabular-nums dark:[color-scheme:dark]"
          />
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-400">{error}</p>}
    </section>
  );
}

export function Switch({ isOn }) {
  return (
    <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-200 ${isOn ? 'bg-emerald-600' : 'bg-slate-400'}`}>
      <span className={`h-5 w-5 rounded-full bg-white transition-transform duration-200 ${isOn ? 'translate-x-5' : ''}`} />
    </span>
  );
}
