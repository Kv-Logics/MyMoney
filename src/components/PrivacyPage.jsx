import React, { useEffect } from 'react';

const CONTACT = 'keerthivasan.220722@gmail.com';

const SECTIONS = [
  ['What we store', [
    'Your name and email address, and a scrambled copy of your password and PIN if you set them.',
    'If you sign in with Google: your name, email address and Google account ID. We never see your Google password, and we do not ask for access to your Gmail, contacts or files.',
    'What you enter: expenses, budgets, savings goals, pocket money, profit, tasks, categories and settings.',
    'A log of actions in your account, how often you use the AI features, and your notification details if you turn on reminders.'
  ]],
  ['How we use it', [
    'To sign you in, keep your records, show your reports and send the reminders you turn on.',
    'We do not sell your data or show ads.'
  ]],
  ['Who else handles it', [
    'Vercel hosts the website, Render runs our server and MongoDB Atlas stores the records.',
    'Google Gemini reads the text you say or type when you use "Speak or type expenses". Turning speech into text is done by your browser or phone, which may send the sound to its own provider.',
    'Groq writes reminder messages. It receives your name, the day\'s total spending, the number of expenses and the day\'s profit.',
    'ChatGPT, or another assistant, can read and change your records only if you connect it.',
    'People you choose in Family sharing can see your expenses until you remove them.'
  ]],
  ['On your device', [
    'The app keeps you signed in and saves a copy of your records on your device so it opens faster and works without internet. Logging out removes that copy. Changes not yet sent to our server stay on your device until you log in again there.'
  ]],
  ['Keeping and deleting', [
    'We keep your records until you delete them or your account.',
    'To delete everything, open Settings and choose "Delete my account". Your account and records are removed from our database straight away and cannot be brought back. We keep only a note that the account was deleted, with its email address.'
  ]]
];

export default function PrivacyPage() {
  useEffect(() => { document.title = 'Privacy policy | MyMoney'; }, []);

  return (
    <main className="min-h-screen bg-white px-6 py-12 text-slate-800 dark:bg-night dark:text-slate-200">
      <div className="mx-auto max-w-2xl">
        <a href="/" className="inline-flex min-h-[44px] items-center gap-3 text-lg font-semibold text-slate-900 dark:text-white">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          MyMoney
        </a>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">Privacy policy</h1>
        <p className="mt-2 text-sm text-content-muted dark:text-slate-400">Last updated 30 December 2026</p>
        <p className="mt-6 text-base leading-relaxed">MyMoney helps you record and understand your spending. This page covers the website and the Android app.</p>

        {SECTIONS.map(([title, points]) => (
          <section key={title} className="mt-8">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed">
              {points.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </section>
        ))}

        <section className="mt-8">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Questions</h2>
          <p className="mt-3 text-base leading-relaxed">
            Write to <a href={`mailto:${CONTACT}`} className="break-words font-medium text-emerald-800 underline dark:text-emerald-300">{CONTACT}</a>. If this policy changes, we will update this page and its date.
          </p>
        </section>
      </div>
    </main>
  );
}
