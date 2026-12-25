import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const TITLES = {
  expenses: 'Expenses',
  profit: 'Profit',
  budgets: 'Budgets and savings',
  reports: 'Reports',
  'ai-agent': 'Speak or type expenses',
  tasks: 'Tasks',
  sharing: 'Family sharing',
  settings: 'Settings',
  'audit-log': 'Activity log'
};

export default function AppHeader() {
  const { activeTab, setIsMobileMenuOpen } = useApp();

  // Pages opened from the menu go back to it
  const isFromMenu = activeTab !== 'expenses';
  return (
    <header className={`flex min-h-[56px] shrink-0 items-center border-b border-border-subtle bg-white dark:border-night-line dark:bg-night-raised ${isFromMenu ? 'pl-1 pr-5' : 'px-5'}`}>
      {isFromMenu && (
        <button type="button" onClick={() => setIsMobileMenuOpen(true)} aria-label="Back to menu" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-night-control">
          <ArrowLeft className="h-6 w-6" />
        </button>
      )}
      <h1 className="truncate text-xl font-semibold text-slate-900 dark:text-white">{TITLES[activeTab]}</h1>
    </header>
  );
}
