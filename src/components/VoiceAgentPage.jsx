import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { API_BASE, fetchWithAuth } from '../api';
import { localDateStr, shortDate } from '../pocketMoney';
import { Mic, Square, ArrowUp, RotateCcw, Settings2, Trash2, Check } from 'lucide-react';
import CategoryIcon from './CategoryIcon';

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const KEY_GUIDE_URL = 'https://github.com/Kv-Logics/MyMoney/blob/main/docs/05-GEMINI-API-KEY-SETUP-GUIDE.md';
const EXAMPLES = ['Morning milk 40 and dosa 60', 'Petrol 500 by UPI', 'Yesterday biryani 350 cash'];
const MIC_ERRORS = {
  'not-allowed': 'Microphone is blocked. Allow it in your browser settings, or type instead.',
  'no-speech': 'I did not hear anything. Tap the mic and try again.',
  network: 'Voice needs an internet connection. You can type instead.'
};

export default function VoiceAgentPage() {
  const { categories, paymentMethods, settings, setExpenses } = useApp();
  const [savedKey, setSavedKey] = useState(localStorage.getItem('mymoney_gemini_key') || '');
  const [keyInput, setKeyInput] = useState(savedKey);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [busy, setBusy] = useState(null); // null | 'reading' | 'saving'
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  useEffect(() => {
    if (messages.length > 0) endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages, drafts.length, busy]);

  const say = (sender, text) => setMessages((prev) => [...prev, { sender, text }]);

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsRecording(false);
  };

  const startListening = () => {
    setError('');
    const typed = input.trim();
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-IN';
    recognition.onresult = (event) => {
      const heard = Array.from(event.results, (result) => result[0].transcript).join(' ');
      setInput(`${typed} ${heard}`.replace(/\s+/g, ' ').trim());
    };
    recognition.onerror = (event) => {
      if (event.error !== 'aborted') setError(MIC_ERRORS[event.error] || 'Voice stopped working. You can type instead.');
    };
    recognition.onend = () => setIsRecording(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsRecording(true);
    } catch (err) {
      console.error('Could not start voice input:', err);
      setError('Voice could not start. You can type instead.');
    }
  };

  const send = async (text) => {
    const narration = text.trim();
    if (!narration || busy) return;
    if (isRecording) {
      recognitionRef.current?.abort();
      setIsRecording(false);
    }

    setError('');
    setInput('');
    say('user', narration);
    setBusy('reading');
    try {
      const res = await fetchWithAuth(`${API_BASE}/ai/parse-voice-chat`, {
        method: 'POST',
        body: JSON.stringify({
          narration,
          conversation_history: messages,
          existing_drafts: drafts,
          categories,
          payment_methods: paymentMethods,
          currency: settings.currency,
          today: localDateStr(),
          gemini_api_key: savedKey
        })
      });
      if (res.status === 401) {
        say('agent', 'Sign in to use AI Mode.');
        return;
      }
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      const data = await res.json();
      setDrafts(data.extracted_expenses || []);
      say('agent', data.reply_message);
    } catch (err) {
      console.error('AI Mode request failed:', err);
      setMessages((prev) => prev.slice(0, -1));
      setInput(narration);
      setError('That did not go through. Your message is still here, so try sending it again.');
    } finally {
      setBusy(null);
    }
  };

  const updateAmount = (index, amount) =>
    setDrafts((prev) => prev.map((draft, i) => (i === index ? { ...draft, amount } : draft)));

  const saveDrafts = async () => {
    setError('');
    setBusy('saving');
    const failed = [];
    for (const draft of drafts) {
      try {
        const res = await fetchWithAuth(`${API_BASE}/expenses`, {
          method: 'POST',
          body: JSON.stringify({
            title: draft.title || 'Expense',
            amount: Number(draft.amount),
            category: draft.category || 'Miscellaneous',
            payment_method: draft.payment_method || 'Cash',
            date: draft.date || localDateStr(),
            time: draft.time || '',
            location: draft.location || '',
            description: draft.description || ''
          })
        }, 0);
        if (!res.ok) failed.push(draft);
      } catch (err) {
        console.error('Could not save expense:', err);
        failed.push(draft);
      }
    }

    const savedCount = drafts.length - failed.length;
    setDrafts(failed);
    if (savedCount > 0) {
      say('agent', `Saved ${savedCount} ${savedCount === 1 ? 'expense' : 'expenses'}.`);
      try {
        const res = await fetchWithAuth(`${API_BASE}/expenses`);
        if (res.ok) setExpenses(await res.json());
      } catch (err) {
        console.warn('Saved, but the expense list did not refresh:', err);
      }
    }
    if (failed.length > 0) {
      setError(`${failed.length} could not be saved. ${failed.length === 1 ? 'It is' : 'They are'} still in the list, so you can try again.`);
    }
    setBusy(null);
  };

  const saveKey = (e) => {
    e.preventDefault();
    const key = keyInput.trim();
    if (key) localStorage.setItem('mymoney_gemini_key', key);
    else localStorage.removeItem('mymoney_gemini_key');
    setSavedKey(key);
    setIsSettingsOpen(false);
  };

  const total = drafts.reduce((sum, draft) => sum + (Number(draft.amount) || 0), 0);
  const canSave = drafts.length > 0 && drafts.every((draft) => Number(draft.amount) > 0);
  const isEmpty = messages.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col min-h-[calc(100dvh-10.5rem)] md:min-h-[calc(100dvh-7.5rem)]">
      <div className="flex items-center justify-end gap-1 -mt-2">
        {!isEmpty && (
          <button type="button" onClick={() => { setMessages([]); setDrafts([]); setError(''); }} disabled={!!busy} className="btn-secondary !bg-transparent">
            <RotateCcw className="w-4 h-4" /> Start over
          </button>
        )}
        <button type="button" onClick={() => setIsSettingsOpen((open) => !open)} aria-expanded={isSettingsOpen} aria-label="AI settings" className="icon-btn">
          <Settings2 className="w-5 h-5" />
        </button>
      </div>

      {isSettingsOpen && (
        <form onSubmit={saveKey} className="app-card mb-4 space-y-3 animate-fade-in">
          <div>
            <label htmlFor="gemini-key" className="form-label">Your Gemini API key (optional)</label>
            <input
              id="gemini-key"
              type="password"
              autoComplete="off"
              placeholder="Paste your key"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              className="form-input"
            />
            <p className="mt-1.5 text-xs text-content-muted dark:text-slate-400">
              Understands longer, natural sentences better. Kept on this device and sent with your messages.{' '}
              <a href={KEY_GUIDE_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-700 dark:text-emerald-400 underline">
                How to get one
              </a>
            </p>
          </div>
          <button type="submit" disabled={keyInput.trim() === savedKey} className="btn-primary w-full sm:w-auto">
            {savedKey && !keyInput.trim() ? 'Remove key' : 'Save key'}
          </button>
        </form>
      )}

      <div className="flex flex-1 flex-col gap-3 pb-4">
        {isEmpty ? (
          <div className="m-auto w-full max-w-sm py-6 text-center">
            {SpeechRecognition && (
              <button
                type="button"
                onClick={isRecording ? stopListening : startListening}
                aria-label={isRecording ? 'Stop listening' : 'Start speaking'}
                className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-forest text-white shadow-lg transition-transform active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/40"
              >
                {isRecording && <span className="absolute inset-0 rounded-full bg-forest-mint/50 animate-ping" aria-hidden="true" />}
                {isRecording ? <Square className="relative h-8 w-8 fill-current" /> : <Mic className="relative h-10 w-10 text-forest-mint" />}
              </button>
            )}
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isRecording ? 'Listening' : 'What did you spend?'}
            </h2>
            <p className="mt-2 text-sm text-content-muted dark:text-slate-400">
              {SpeechRecognition ? 'Say it or type it.' : 'Type it in your own words.'} You check everything before it is saved.
            </p>
            <div className="stagger mt-6 space-y-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setInput(example)}
                  className="block w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left text-sm text-slate-700 transition-colors hover:border-emerald-500/60 dark:border-night-line dark:bg-night-raised dark:text-slate-200"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div role="log" aria-live="polite" className="mt-auto flex flex-col gap-3">
            {messages.map((message, index) => (
              <p
                key={index}
                className={`animate-fade-in max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  message.sender === 'user'
                    ? 'self-end rounded-br-md bg-forest text-white'
                    : 'self-start rounded-bl-md bg-white dark:bg-night-raised border border-slate-200 dark:border-night-line text-slate-800 dark:text-slate-200'
                }`}
              >
                {message.text}
              </p>
            ))}
            {busy === 'reading' && (
              <p className="self-start text-sm text-content-muted dark:text-slate-400 animate-pulse">Reading that…</p>
            )}
          </div>
        )}

        {drafts.length > 0 && (
          <section aria-label="Expenses to save" className="app-card animate-fade-in">
            <div className="flex items-baseline justify-between">
              <h3 className="section-title">Check and save</h3>
              <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">{settings.currency}{total.toLocaleString()}</span>
            </div>
            <ul className="mt-2 divide-y divide-slate-100 dark:divide-night-line">
              {drafts.map((draft, index) => (
                <li key={index} className="flex items-center gap-3 py-2.5">
                  <CategoryIcon name={draft.category} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{draft.title}</p>
                    <p className="truncate text-xs text-content-muted dark:text-slate-400">
                      {[draft.category, draft.payment_method, draft.date === localDateStr() ? 'Today' : shortDate(draft.date)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="w-20 shrink-0">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      aria-label={`Amount for ${draft.title}`}
                      value={draft.amount}
                      onChange={(e) => updateAmount(index, e.target.value)}
                      className="form-input !px-2 text-right font-semibold tabular-nums"
                    />
                  </div>
                  <button type="button" onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== index))} disabled={!!busy} aria-label={`Remove ${draft.title}`} className="icon-btn icon-btn-danger -mx-2">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={saveDrafts} disabled={!!busy || !canSave} className="btn-primary mt-3 w-full">
              <Check className="w-4 h-4" />
              {busy === 'saving' ? 'Saving…' : `Save ${drafts.length} ${drafts.length === 1 ? 'expense' : 'expenses'}`}
            </button>
          </section>
        )}
        <div ref={endRef} className="scroll-mb-28" />
      </div>

      <div className="sticky -bottom-4 md:-bottom-6 z-10 -mx-4 bg-slate-50 px-4 pb-4 pt-2 dark:bg-night md:mx-0 md:px-0">
        {error && <p role="alert" className="mb-2 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
        <form
          onSubmit={(e) => { e.preventDefault(); send(input); }}
          className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm transition-colors focus-within:border-emerald-500/60 dark:border-night-active dark:bg-night-raised"
        >
          <input
            type="text"
            aria-label="Your spending"
            placeholder={isRecording ? 'Listening…' : drafts.length > 0 ? 'Add more, or "change dosa to 90"' : 'Lunch 200 by UPI'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500 sm:text-sm"
          />
          {SpeechRecognition && !isEmpty && (
            <button
              type="button"
              onClick={isRecording ? stopListening : startListening}
              aria-label={isRecording ? 'Stop listening' : 'Start speaking'}
              className={`icon-btn md:!w-10 md:!h-10 ${isRecording ? '!bg-rose-600 !text-white animate-pulse' : ''}`}
            >
              {isRecording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
            </button>
          )}
          <button
            type="submit"
            aria-label="Send"
            disabled={!!busy || !input.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition-colors hover:bg-emerald-700 disabled:opacity-40 md:h-10 md:w-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
