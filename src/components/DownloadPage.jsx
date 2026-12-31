import React, { useEffect, useState } from 'react';
import { rememberDownload } from '../appDownload';
import { Download } from 'lucide-react';
import PhoneDemo, { PhoneFrame } from './PhoneDemo';

// Always the newest release: vercel.json forwards this address to the latest APK
const APK_URL = '/downloads/mymoney.apk';
const isAndroid = /android/i.test(navigator.userAgent);
const isApple = /iphone|ipad|ipod/i.test(navigator.userAgent);

const STEPS = [
  { title: 'Download', text: 'Wait for the file to finish downloading.' },
  { title: 'Open the file', text: 'If your phone asks, allow installs from this browser.' },
  { title: 'Install', text: 'Already have MyMoney? Tap Update and your records stay.' }
];

const mainButton = 'flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-white px-7 text-base font-semibold text-forest transition-colors hover:bg-emerald-50 active:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest-mint';
const wrap = 'mx-auto w-full max-w-6xl px-6';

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
      await navigator.clipboard.writeText(`${window.location.origin}/download`);
      setIsCopied(true);
    } catch (err) {
      console.error('Could not copy the link:', err);
    }
  };

  return (
    <main className="min-h-screen bg-white text-slate-900">
      <section className="bg-forest text-white">
        <div className={`${wrap} pt-6`}>
          <a href="/" className="inline-flex min-h-[48px] items-center gap-3 text-lg font-semibold">
            <img src="/app-icon-512.png" alt="" className="h-10 w-10 rounded-xl" />
            MyMoney
          </a>
        </div>
        <div className={`${wrap} grid items-center gap-14 pb-16 pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pb-20`}>
          <div>
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">Know your money, and it grows.</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-white/85">
              {isAndroid
                ? 'Your download is starting. When it finishes, open the file and tap Install.'
                : isApple
                  ? 'The app is for Android phones. On this device you can use MyMoney in the browser.'
                  : 'Write down what you spend and see your whole month at a glance. Free, for Android phones.'}
            </p>
            <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center lg:flex-col lg:items-start xl:flex-row xl:items-center">
              {isApple ? <a href="/" className={mainButton}>Open MyMoney</a> : (
                <a href={APK_URL} onClick={rememberDownload} className={mainButton}>
                  <Download className="h-5 w-5" aria-hidden="true" />
                  {isAndroid ? 'Download again' : 'Download for Android'}
                </a>
              )}
              <button type="button" onClick={copyLink} className="min-h-[56px] rounded-2xl px-5 text-base font-medium text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest-mint">
                <span aria-live="polite">{isCopied ? 'Link copied' : 'Copy link to share'}</span>
              </button>
            </div>
            {isAndroid && <p className="mt-3 text-sm text-white/75">Nothing happening? Open this page in Chrome. Some chat apps block downloads.</p>}
            {!isAndroid && !isApple && (
              <div className="mt-10 hidden items-center gap-5 lg:flex">
                <img src="/download/qr.svg" alt="QR code that opens this page" className="h-28 w-28 rounded-xl" />
                <p className="max-w-[14rem] text-base text-white/85">Scan with your phone's camera and the download starts there.</p>
              </div>
            )}
          </div>
          <PhoneDemo />
        </div>
      </section>

      {!isApple && (
        <section className={`${wrap} py-16 sm:py-20`}>
          <h2 className="text-3xl font-semibold tracking-tight">On your phone in a minute</h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="border-t-2 border-forest pt-4">
                <h3 className="text-lg font-semibold"><span className="mr-2 tabular-nums text-emerald-700">{i + 1}</span>{step.title}</h3>
                <p className="mt-1 text-base text-slate-600">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="overflow-hidden bg-emerald-50">
        <div className={`${wrap} grid items-center gap-12 pt-16 md:grid-cols-2 lg:pt-20`}>
          <div className="md:pb-20">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Your month on one calendar</h2>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-700">
              Darker days are the ones you spent more on. Tap a date to see breakfast, lunch, snacks, dinner and everything else.
            </p>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-700">Prefer it dark? Switch the whole app to dark mode.</p>
          </div>
          <div className="flex h-[380px] justify-center gap-4 sm:h-[460px] sm:gap-6">
            <PhoneFrame isSmall className="h-fit w-1/2 max-w-[250px]">
              <img src="/download/calendar.webp" alt="December calendar with the amount spent on each day" loading="lazy" className="h-full w-full" />
            </PhoneFrame>
            <PhoneFrame isSmall className="mt-14 h-fit w-1/2 max-w-[250px]">
              <img src="/download/dark.webp" alt="Home page with the month total in dark mode" loading="lazy" className="h-full w-full" />
            </PhoneFrame>
          </div>
        </div>
      </section>

      <footer className={`${wrap} flex flex-col gap-1 py-8 text-base text-slate-600 sm:flex-row sm:items-center sm:gap-8`}>
        <span className="sm:mr-auto">Screens show made-up records.</span>
        <a href="/" className="inline-flex min-h-[48px] items-center font-medium text-emerald-800 hover:underline">Use it in the browser</a>
        <a href="/privacy" className="inline-flex min-h-[48px] items-center font-medium text-emerald-800 hover:underline">Privacy policy</a>
      </footer>
    </main>
  );
}
