import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE, fetchWithAuth } from './api.js';

// Expense changes are kept on this device first and sent to the server when it can be reached.
// Each person has their own list, so logging out never sends or shows someone else's changes.
// { [expense id]: { rev, type: 'create' | 'edit' | 'delete', body, rejected } }
const keyFor = (email) => `mymoney_pending:${email}`;
const CACHE_KEY = 'mymoney_cache';
const RETRY_EVERY = 20000;

export const idOf = (expense) => expense.id || expense._id;

// The same shape as the server's own ids, so an expense keeps one id from the first tap
export function newExpenseId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const seconds = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  return seconds + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function readPending(email) {
  try {
    return JSON.parse(localStorage.getItem(keyFor(email))) || {};
  } catch {
    return {};
  }
}

export const clearPending = (email) => localStorage.removeItem(keyFor(email));

// A later change to the same expense replaces the one still waiting
export function withChange(pending, id, change) {
  const waiting = pending[id];
  const isNew = waiting?.type === 'create' && change.type === 'edit';
  return { ...pending, [id]: { ...change, type: isNew ? 'create' : change.type, rev: newExpenseId() } };
}

// What the person should see: the server's list with their waiting changes on top
export function applyPending(expenses, pending) {
  const ids = Object.keys(pending);
  if (ids.length === 0) return expenses;
  const known = new Set(expenses.map(idOf));
  const mark = (id) => ({ waiting: !pending[id].rejected, rejected: Boolean(pending[id].rejected) });
  const added = ids
    .filter((id) => !known.has(id) && pending[id].type === 'create')
    .map((id) => ({ ...pending[id].body, id, ...mark(id) }));
  return [
    ...added.reverse(),
    ...expenses
      .filter((e) => pending[idOf(e)]?.type !== 'delete')
      .map((e) => (pending[idOf(e)] ? { ...e, ...pending[idOf(e)].body, ...mark(idOf(e)) } : e))
  ];
}

const put = (list, saved) => (list.some((e) => idOf(e) === saved.id)
  ? list.map((e) => (idOf(e) === saved.id ? saved : e))
  : [saved, ...list]);

// The app opens on this copy, so it follows every change to the server's list
const readCache = () => JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');

// Replaces some of the saved records, so the next opening starts with them
export function saveToCache(fields) {
  const cache = readCache();
  if (cache) localStorage.setItem(CACHE_KEY, JSON.stringify({ ...cache, ...fields }));
}

export const updateCache = (change) => saveToCache({ expenses: change(readCache()?.expenses || []) });

function send(id, { type, body }) {
  if (type === 'delete') return fetchWithAuth(`${API_BASE}/expenses/${id}`, { method: 'DELETE' });
  return fetchWithAuth(`${API_BASE}/expenses${type === 'edit' ? `/${id}` : ''}`, {
    method: type === 'edit' ? 'PUT' : 'POST',
    body: JSON.stringify(type === 'edit' ? body : { ...body, id })
  });
}

export function useExpenseSync({ email, canSend }) {
  const [serverExpenses, setServerExpenses] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY))?.expenses || [];
    } catch {
      return [];
    }
  });
  const [pending, setPending] = useState(() => readPending(email));
  // Goes up with every change the server accepts, so a list asked for earlier is known to be old
  const writes = useRef(0);
  const sending = useRef(false);
  const latest = useRef({});
  latest.current = { email, canSend };

  useEffect(() => setPending(readPending(email)), [email]);

  // Storage is read again each time, because another tab may have changed it
  const change = useCallback((owner, edit) => {
    const next = edit(readPending(owner));
    if (Object.keys(next).length) localStorage.setItem(keyFor(owner), JSON.stringify(next));
    else clearPending(owner);
    if (latest.current.email === owner) setPending(next);
  }, []);

  const flush = useCallback(async () => {
    const { email: owner, canSend: allowed } = latest.current;
    if (!owner || !allowed || sending.current) return;
    sending.current = true;
    const isStillOwner = () => latest.current.email === owner && latest.current.canSend;
    try {
      for (;;) {
        const next = Object.entries(readPending(owner)).find(([, item]) => !item.rejected);
        if (!next || !isStillOwner()) break;
        const [id, item] = next;
        const res = await send(id, item);
        if (!isStillOwner()) break;
        const isGone = res.status === 404 && item.type !== 'create';
        if (!res.ok && !isGone) {
          // Signed out, busy or broken: keep it and try later. Anything else needs the person.
          if (res.status === 401 || res.status === 408 || res.status === 429 || res.status >= 500) break;
          change(owner, (all) => (all[id]?.rev === item.rev ? { ...all, [id]: { ...item, rejected: true } } : all));
          continue;
        }
        const saved = item.type === 'delete' || isGone ? null : await res.json();
        const apply = (list) => (saved ? put(list, saved) : list.filter((e) => idOf(e) !== id));
        writes.current += 1;
        updateCache(apply);
        setServerExpenses(apply);
        // Changed again while this was on its way: the newer version still has to go
        change(owner, (all) => {
          if (all[id]?.rev !== item.rev) return all;
          const { [id]: _sent, ...rest } = all;
          return rest;
        });
      }
    } catch (err) {
      console.debug('Expenses stay on this device for now:', err?.message || err);
    } finally {
      sending.current = false;
    }
  }, [change]);

  const count = Object.values(pending).filter((item) => !item.rejected).length;

  useEffect(() => {
    if (!canSend || count === 0) return undefined;
    flush();
    const timer = setInterval(flush, RETRY_EVERY);
    const handleReturn = () => { if (document.visibilityState === 'visible') flush(); };
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', handleReturn);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', flush);
      document.removeEventListener('visibilitychange', handleReturn);
    };
  }, [canSend, count, email, flush]);

  useEffect(() => {
    const handleOtherTab = (event) => {
      if (event.key === keyFor(email)) setPending(readPending(email));
    };
    window.addEventListener('storage', handleOtherTab);
    return () => window.removeEventListener('storage', handleOtherTab);
  }, [email]);

  const queue = (id, item) => {
    change(email, (all) => withChange(all, id, item));
    flush();
  };

  return {
    expenses: useMemo(() => applyPending(serverExpenses, pending), [serverExpenses, pending]),
    setExpenses: setServerExpenses,
    waitingCount: count,
    writes,
    // Both throw only when this device has no room left to keep the change
    saveExpense: (id, body) => (id
      ? queue(id, { type: 'edit', body })
      : queue(newExpenseId(), { type: 'create', body })),
    deleteExpense: (id) => queue(id, { type: 'delete' })
  };
}
