import React from 'react';
import { Home, ReceiptText, Plus, Menu } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CHATGPT_LOGO, openChatGPT } from '../../chatgpt';

function Item({ label, isCurrent, children, ...props }) {
  return (
    <button
      type="button"
      aria-current={isCurrent ? 'page' : undefined}
      className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-xs active:opacity-60 ${isCurrent ? 'font-semibold text-emerald-800 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-400'}`}
      {...props}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

export default function AppBottomBar({ onAddExpense }) {
  const { activeTab, setActiveTab, isMobileMenuOpen, setIsMobileMenuOpen } = useApp();
  const open = (tab) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };
  const isMenu = isMobileMenuOpen || !['dashboard', 'expenses'].includes(activeTab);
  const stroke = (isCurrent) => (isCurrent ? 2.25 : 1.75);

  return (
    <nav aria-label="Main" className="shrink-0 border-t border-border-subtle bg-white px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] dark:border-night-line dark:bg-night-raised">
      <div className="mx-auto flex max-w-lg items-center">
        <Item label="Home" isCurrent={!isMenu && activeTab === 'dashboard'} onClick={() => open('dashboard')}>
          <Home className="h-6 w-6" strokeWidth={stroke(!isMenu && activeTab === 'dashboard')} aria-hidden="true" />
        </Item>
        <Item label="Expenses" isCurrent={!isMenu && activeTab === 'expenses'} onClick={() => open('expenses')}>
          <ReceiptText className="h-6 w-6" strokeWidth={stroke(!isMenu && activeTab === 'expenses')} aria-hidden="true" />
        </Item>
        <div className="flex flex-1 justify-center">
          <button type="button" onClick={onAddExpense} aria-label="Add expense" className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-700 text-white active:opacity-80 dark:bg-emerald-600">
            <Plus className="h-7 w-7" aria-hidden="true" />
          </button>
        </div>
        <Item label="ChatGPT" onClick={openChatGPT}>
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current p-px" aria-hidden="true"><path d={CHATGPT_LOGO} /></svg>
        </Item>
        <Item label="Menu" isCurrent={isMenu} aria-expanded={isMobileMenuOpen} onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
          <Menu className="h-6 w-6" strokeWidth={stroke(isMenu)} aria-hidden="true" />
        </Item>
      </div>
    </nav>
  );
}
