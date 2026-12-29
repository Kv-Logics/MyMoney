import { useSyncExternalStore } from 'react';
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNativeApp } from '../api';

// One notification a day, sent by the phone itself, so it needs no internet and no server
const KEY = 'mymoney_reminder';
const CHANNEL = 'daily-reminder';
const ID = 1;

function load() {
  try {
    return { isOn: false, time: '21:00', ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { isOn: false, time: '21:00' };
  }
}

let state = load();
const listeners = new Set();
const save = (patch) => {
  state = { ...state, ...patch };
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((notify) => notify());
};
const subscribe = (notify) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export const useReminder = () => useSyncExternalStore(subscribe, () => state);

export const sayTime = (time) => new Date(`2024-01-01T${time}:00`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

async function schedule(time) {
  const [hour, minute] = time.split(':').map(Number);
  await LocalNotifications.createChannel({ id: CHANNEL, name: 'Daily reminder', importance: 4 });
  // The same id replaces the one set before
  await LocalNotifications.schedule({
    notifications: [{
      id: ID,
      channelId: CHANNEL,
      title: 'What did you spend today?',
      body: 'Tap to add it. It takes a few seconds.',
      schedule: { on: { hour, minute, second: 0 }, allowWhileIdle: true }
    }]
  });
}

// Resolves to false when the phone does not allow notifications
export async function turnOnReminder(time) {
  if (isNativeApp) {
    const { display } = await LocalNotifications.requestPermissions();
    if (display !== 'granted') return false;
    await schedule(time);
  }
  save({ isOn: true, time });
  return true;
}

export async function turnOffReminder() {
  if (isNativeApp) await LocalNotifications.cancel({ notifications: [{ id: ID }] });
  save({ isOn: false });
}

// Android forgets the reminder when the app is updated, so it is set again each time the app opens
export async function startReminder(onTap) {
  if (!isNativeApp) return;
  try {
    await LocalNotifications.addListener('localNotificationActionPerformed', onTap);
    if (!state.isOn) return;
    const { display } = await LocalNotifications.checkPermissions();
    if (display === 'granted') await schedule(state.time);
    else save({ isOn: false });
  } catch (err) {
    console.warn('Could not set the reminder:', err);
  }
}
