import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CHATGPT_LOGO } from '../chatgpt';

const SERVER_URL = 'https://mymoney-jd0n.onrender.com/mcp';
const KEY = 'mm_live_YOUR_API_KEY';
const APPS = [['chatgpt', 'ChatGPT'], ['claude', 'Claude'], ['cursor', 'Cursor']];
const QUESTIONS = ['How much did I spend on food this week?', 'Add 120 for lunch today', 'Am I still inside my budget?'];

// Claude's settings file only starts programs, so mcp-remote carries the requests to our address
const CLAUDE_CONFIG = JSON.stringify({
  mcpServers: {
    mymoney: {
      command: 'npx',
      args: ['-y', 'mcp-remote', SERVER_URL, '--header', 'Authorization:${MYMONEY_AUTH}'],
      env: { MYMONEY_AUTH: `Bearer ${KEY}` },
    },
  },
}, null, 2);
const CURSOR_CONFIG = JSON.stringify({
  mcpServers: { mymoney: { url: SERVER_URL, headers: { Authorization: `Bearer ${KEY}` } } },
}, null, 2);

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:focus-visible:outline-forest-mint';
const strong = 'font-semibold text-slate-900 dark:text-white';
const code = 'break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] text-slate-800 dark:bg-night-control dark:text-slate-200';

function CopyButton({ text, label }) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!result) return undefined;
    const timer = setTimeout(() => setResult(null), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult('Copied');
    } catch {
      setResult('Select and copy');
    }
  };

  const Icon = result === 'Copied' ? Check : Copy;
  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-forest px-4 text-sm font-medium text-white transition-colors hover:bg-forest-deep dark:bg-emerald-700 dark:hover:bg-emerald-600 ${focusRing}`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span aria-live="polite">{result || label}</span>
    </button>
  );
}

function Step({ number, title, isLast, children }) {
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!isLast && <span className="absolute bottom-0 left-4 top-8 w-px bg-border-subtle dark:bg-night-line" aria-hidden="true" />}
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-forest-mint" aria-hidden="true">
        {number}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <h4 className={`text-base ${strong}`}>{title}</h4>
        <div className="mt-1 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{children}</div>
      </div>
    </li>
  );
}

function ChatGptSteps() {
  return (
    <>
      <Step number={1} title="Open Plugins in ChatGPT">
        <p>Use a computer. In Plugins, press <b className={strong}>Add</b>, then <b className={strong}>Add custom MCP server</b>.</p>
        <a
          href="https://chatgpt.com/plugins"
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-night-active dark:text-slate-100 dark:hover:bg-night-control ${focusRing}`}
        >
          Open ChatGPT Plugins <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
        <p className="text-content-muted dark:text-slate-400">
          No such button? OpenAI lists this for Business, Enterprise and Edu plans, so your plan may not have it.
        </p>
      </Step>
      <Step number={2} title="Paste the MyMoney address">
        <p>Name it MyMoney, paste this under Connection, and leave Authentication on OAuth. Tick the box, then press <b className={strong}>Create as a plugin</b>.</p>
        <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-slate-50 p-3 dark:border-night-line dark:bg-night-control sm:flex-row sm:items-center sm:justify-between">
          <span className="select-all break-all font-mono text-[13px] text-slate-800 dark:text-slate-200">{SERVER_URL}</span>
          <CopyButton text={SERVER_URL} label="Copy address" />
        </div>
      </Step>
      <Step number={3} title="Sign in to MyMoney" isLast>
        <p>Use the same Google account or password as here. Then start a chat, type <b className={strong}>@</b> and pick MyMoney.</p>
      </Step>
    </>
  );
}

function KeySteps({ config, place, restart, onOpenSettings }) {
  return (
    <>
      <Step number={1} title="Create your key">
        <p>It works like a password for your records, so do not share it.</p>
        <button
          type="button"
          onClick={onOpenSettings}
          className={`inline-flex min-h-[44px] items-center rounded-xl border border-border px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-night-active dark:text-slate-100 dark:hover:bg-night-control ${focusRing}`}
        >
          Open Settings
        </button>
      </Step>
      <Step number={2} title="Add these settings">
        {place}
        <pre tabIndex={0} className={`overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-[13px] leading-relaxed text-slate-200 dark:bg-black/40 ${focusRing}`}>{config}</pre>
        <CopyButton text={config} label="Copy settings" />
        <p>Put your own key in place of <code className={code}>{KEY}</code>.</p>
      </Step>
      <Step number={3} title={restart} isLast>
        <p>MyMoney then appears in its list of tools.</p>
      </Step>
    </>
  );
}

export default function McpGuideModal({ isOpen, onClose }) {
  const { setActiveTab } = useApp();
  const [app, setApp] = useState('chatgpt');
  const dialog = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const opener = document.activeElement;
    dialog.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      // Keep the keyboard inside the dialog
      const items = [...dialog.current.querySelectorAll('button:not([tabindex="-1"]), a[href], pre[tabindex]')];
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey ? at === first || at === dialog.current : at === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
    // onClose is a new function on every render of the page behind
  }, [isOpen]);

  if (!isOpen) return null;

  const openSettings = () => {
    onClose();
    setActiveTab('settings');
  };

  const moveTab = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = (APPS.findIndex(([id]) => id === app) + step + APPS.length) % APPS.length;
    setApp(APPS[next][0]);
    e.currentTarget.children[next].focus();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 animate-fade-in sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="glass-modal flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border-subtle shadow-2xl outline-none dark:border-night-line sm:max-w-2xl sm:rounded-2xl"
      >
        <header className="shrink-0 bg-forest px-5 pb-6 pt-5 text-white sm:px-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3" aria-hidden="true">
              <img src="/favicon.svg" alt="" className="h-11 w-11 rounded-xl ring-1 ring-white/20" />
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 rounded-full bg-forest-amber" />)}
              </span>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-900">
                <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current"><path d={CHATGPT_LOGO} /></svg>
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest-mint"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <h3 id="connect-title" className="mt-5 text-2xl font-semibold tracking-tight">Connect MyMoney to ChatGPT</h3>
          <p className="mt-1 text-base text-white/80">Ask about your spending, or add an expense, just by chatting.</p>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 sm:px-7">
          <div role="tablist" aria-label="App to connect" onKeyDown={moveTab} className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-night-control">
            {APPS.map(([id, name]) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`connect-tab-${id}`}
                aria-selected={app === id}
                aria-controls="connect-steps"
                tabIndex={app === id ? 0 : -1}
                onClick={() => setApp(id)}
                className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${focusRing} ${
                  app === id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-night-active dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {name}
              </button>
            ))}
          </div>

          {app === 'chatgpt' && (
            <a
              href="/mymoney-chatgpt-guide.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-4 flex min-h-[56px] items-center gap-3 rounded-xl border border-border-subtle px-4 py-2 transition-colors hover:bg-slate-50 dark:border-night-line dark:hover:bg-night-control ${focusRing}`}
            >
              <span className="min-w-0 flex-1">
                <span className={`block text-sm ${strong}`}>Guide with pictures</span>
                <span className="block text-sm text-content-muted dark:text-slate-400">PDF, 3 pages. Easy to follow or send to family.</span>
              </span>
              <Download className="h-5 w-5 shrink-0 text-emerald-700 dark:text-forest-mint" aria-hidden="true" />
            </a>
          )}

          <ol key={app} id="connect-steps" role="tabpanel" aria-labelledby={`connect-tab-${app}`} className="mt-6 animate-fade-in">
            {app === 'chatgpt' && <ChatGptSteps />}
            {app === 'claude' && (
              <KeySteps
                config={CLAUDE_CONFIG}
                restart="Restart Claude"
                onOpenSettings={openSettings}
                place={<p>In the Claude desktop app, open <b className={strong}>Settings, Developer, Edit config</b> and add this. Your computer needs Node.js.</p>}
              />
            )}
            {app === 'cursor' && (
              <KeySteps
                config={CURSOR_CONFIG}
                restart="Restart Cursor"
                onOpenSettings={openSettings}
                place={<p>Save this as <code className={code}>.cursor/mcp.json</code> in your home folder. Keep it out of shared projects, because it holds your key.</p>}
              />
            )}
          </ol>

          <section className="mt-7 border-t border-border-subtle pt-6 dark:border-night-line">
            <h4 className={`text-base ${strong}`}>Then ask things like</h4>
            <ul className="mt-3 flex flex-col items-end gap-2">
              {QUESTIONS.map((q) => (
                <li key={q} className="rounded-2xl rounded-br-md bg-accent-soft px-4 py-2.5 text-sm text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100">{q}</li>
              ))}
            </ul>
          </section>

          <section className="mt-7 border-t border-border-subtle pt-6 dark:border-night-line">
            <h4 className={`text-base ${strong}`}>What it can do with your records</h4>
            <dl className="mt-3 grid gap-x-6 gap-y-4 text-sm leading-relaxed sm:grid-cols-2">
              <div>
                <dt className={strong}>See and change</dt>
                <dd className="mt-0.5 text-slate-600 dark:text-slate-300">Expenses, budgets, pocket money and profit. Apart from budgets, it can delete these too.</dd>
              </div>
              <div>
                <dt className={strong}>Only see</dt>
                <dd className="mt-0.5 text-slate-600 dark:text-slate-300">Your savings goals and your profile.</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
