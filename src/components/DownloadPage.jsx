import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

// Always the newest release: vercel.json forwards this address to the latest APK
const APK_URL = '/downloads/mymoney.apk';
const isAndroid = /android/i.test(navigator.userAgent);
const isApple = /iphone|ipad|ipod/i.test(navigator.userAgent);

const STEPS = [
  'Wait for the download to finish.',
  'Open the file. If your phone asks, allow installs from this browser.',
  'Tap Install. If you already have MyMoney, tap Update and your records stay.'
];

export default function DownloadPage() {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    document.title = 'Download MyMoney for Android';
    if (!isAndroid) return undefined;
    const timer = setTimeout(() => { window.location.href = APK_URL; }, 600);
    return () => clearTimeout(timer);
  }, []);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/downloads`);
      setIsCopied(true);
    } catch (err) {
      console.error('Could not copy the link:', err);
    }
  };

  return (
    <main className="flex min-h-screen flex-col justify-center bg-forest px-6 py-12 text-white">
      <div className="mx-auto w-full max-w-md">
        <img src="/app-icon-512.png" alt="" className="h-16 w-16 rounded-2xl" />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">
          {isAndroid ? 'Your download is starting' : 'MyMoney for Android'}
        </h1>
        <p className="mt-2 text-base text-white/80">
          {isApple
            ? 'The app is for Android phones. On this device you can use MyMoney in the browser.'
            : isAndroid
              ? 'This is always the newest version.'
              : 'Open this page on an Android phone and the newest version downloads by itself.'}
        </p>

        {isApple ? (
          <a href="/" className="mt-8 flex min-h-[56px] items-center justify-center rounded-xl bg-white text-base font-semibold text-forest active:opacity-80">Open MyMoney</a>
        ) : (
          <a href={APK_URL} className="mt-8 flex min-h-[56px] items-center justify-center gap-2 rounded-xl bg-white text-base font-semibold text-forest active:opacity-80">
            <Download className="h-5 w-5" aria-hidden="true" />
            {isAndroid ? 'Download again' : 'Download the app'}
          </a>
        )}
        {!isAndroid && (
          <button type="button" onClick={copyLink} className="mt-3 min-h-[48px] w-full rounded-xl text-base font-medium text-white active:opacity-70">
            {isCopied ? 'Link copied' : 'Copy link to share'}
          </button>
        )}

        {!isApple && (
          <ol className="mt-8 space-y-4">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-3 text-base text-white/90">
                <span className="w-5 shrink-0 font-semibold tabular-nums text-forest-mint">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}
        {isAndroid && <p className="mt-8 text-sm text-white/70">Nothing happening? Open this page in Chrome. Some chat apps block downloads.</p>}
      </div>
    </main>
  );
}
