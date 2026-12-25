import React from 'react';
import { X } from 'lucide-react';
import {
  allowInstalls, cancelUpdate, checkForUpdate, dismissUpdate, installUpdate, startUpdate, useAppUpdate
} from '../../native/appUpdate';

const mainButton = 'min-h-[48px] px-5 rounded-xl bg-emerald-700 text-white text-sm font-semibold active:opacity-80 dark:bg-emerald-600';
const quietButton = 'min-h-[48px] px-3 text-sm font-medium text-emerald-800 active:opacity-60 dark:text-emerald-300';

function Steps({ update }) {
  const { status, latest, size, percent, error, failed } = update;

  if (status === 'downloading') {
    return (
      <>
        <p className="text-base font-medium">Downloading version {latest}</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-night-active" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Download progress">
          <div className="h-full origin-left rounded-full bg-emerald-600 transition-transform duration-200" style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
        <div className="-mb-2 mt-1 flex items-center justify-between">
          <span className="text-sm tabular-nums text-content-muted dark:text-slate-400">{percent}% of {size}</span>
          <button type="button" onClick={cancelUpdate} className={`${quietButton} -mr-3`}>Cancel</button>
        </div>
      </>
    );
  }
  if (status === 'permission') {
    return (
      <>
        <p className="text-base font-medium">Allow MyMoney to install its update</p>
        <p className="mt-1 text-sm text-content-muted dark:text-slate-400">
          Android asks this once. Turn on "Allow from this source", then come back here.
        </p>
        <button type="button" onClick={allowInstalls} className={`${mainButton} mt-3`}>Open Android settings</button>
      </>
    );
  }
  if (status === 'installing') {
    return (
      <>
        <p className="text-base font-medium">Installing version {latest}</p>
        <p className="mt-1 text-sm text-content-muted dark:text-slate-400">MyMoney closes when it is done. Open it again to use the new version.</p>
      </>
    );
  }
  if (status === 'ready') {
    return (
      <>
        <p className="text-base font-medium">Version {latest} is downloaded</p>
        <button type="button" onClick={installUpdate} className={`${mainButton} mt-3`}>Install now</button>
      </>
    );
  }
  if (status === 'error') {
    const retry = { check: checkForUpdate, download: startUpdate, install: installUpdate }[failed];
    return (
      <>
        <p className="text-base font-medium">{failed === 'check' ? 'Update check failed' : 'The update stopped'}</p>
        <p className="mt-1 text-sm text-content-muted dark:text-slate-400">{error}</p>
        <button type="button" onClick={retry} className={`${mainButton} mt-3`}>Try again</button>
      </>
    );
  }
  return (
    <>
      <p className="text-base font-medium">Version {latest} is ready</p>
      <p className="mt-0.5 text-sm text-content-muted dark:text-slate-400">{size} download. Your records stay as they are.</p>
      <button type="button" onClick={startUpdate} className={`${mainButton} mt-3`}>Update now</button>
    </>
  );
}

// Shown on the home page while there is something to do
export function AppUpdateNotice() {
  const update = useAppUpdate();
  const { status, latest, dismissed, failed } = update;
  const isOpen = ['downloading', 'permission', 'installing', 'ready'].includes(status)
    || (status === 'available' && dismissed !== latest)
    || (status === 'error' && failed !== 'check');
  if (!isOpen) return null;

  return (
    <section className="relative rounded-card bg-emerald-50 p-4 text-slate-900 dark:bg-night-raised dark:text-white" aria-label="App update" aria-live="polite">
      <Steps update={update} />
      {status === 'available' && (
        <button type="button" onClick={dismissUpdate} aria-label="Not now" className="absolute right-1 top-1 flex h-12 w-12 items-center justify-center text-slate-500 active:opacity-60 dark:text-slate-400">
          <X className="h-5 w-5" />
        </button>
      )}
    </section>
  );
}

// Always visible in Settings
export function AppUpdateSettings() {
  const update = useAppUpdate();
  const { status, installed } = update;
  const hasStep = !['idle', 'checking', 'current'].includes(status);

  return (
    <section className="app-card" aria-live="polite">
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">App version</h3>
      <p className="mt-1 text-sm text-content-muted dark:text-slate-400">
        You have version {installed || 'unknown'}{status === 'current' && ', the latest one'}.
      </p>
      {hasStep ? (
        <div className="mt-4 border-t border-border-subtle pt-4 text-slate-900 dark:border-night-line dark:text-white">
          <Steps update={update} />
        </div>
      ) : (
        <button type="button" onClick={checkForUpdate} disabled={status === 'checking'} className="btn-secondary mt-3 !min-h-[48px] !px-4 !text-sm">
          {status === 'checking' ? 'Checking' : 'Check for updates'}
        </button>
      )}
    </section>
  );
}
