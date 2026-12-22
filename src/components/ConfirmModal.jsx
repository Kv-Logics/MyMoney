import React from 'react';
import { useApp } from '../context/AppContext';
import { Trash2, HelpCircle } from 'lucide-react';

export default function ConfirmModal() {
  const { confirmState, handleConfirmClose } = useApp();

  if (!confirmState.isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-[100] p-0 sm:p-4 transition-all"
      onClick={() => handleConfirmClose(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="glass-modal w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 border border-slate-200 dark:border-night-line shadow-2xl space-y-4"
      >
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            confirmState.isDanger
              ? 'bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/30'
              : 'bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30'
          }`}>
            {confirmState.isDanger ? <Trash2 className="w-6 h-6" /> : <HelpCircle className="w-6 h-6" />}
          </div>
          <div className="space-y-1 pt-1">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">{confirmState.title}</h3>
            <p className="text-xs text-content-muted dark:text-slate-400 leading-relaxed">{confirmState.message}</p>
          </div>
        </div>

        <div className="flex justify-end items-center gap-3 pt-2">
          <button
            onClick={() => handleConfirmClose(false)}
            className="px-4 py-2 min-h-[44px] rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-night-control dark:text-slate-300 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            Cancel
          </button>
          <button
            onClick={() => handleConfirmClose(true)}
            className={`px-5 py-2 min-h-[44px] rounded-lg text-xs font-medium text-white shadow-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
              confirmState.isDanger
                ? 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500/40'
                : 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500/40'
            }`}
          >
            {confirmState.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
