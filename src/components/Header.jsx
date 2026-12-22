import React from 'react';
import { useApp } from '../context/AppContext';
import { Sparkles, Moon, Sun, Bell, Plus, Menu } from 'lucide-react';

export default function Header({ onOpenExpenseModal, onOpenQuickActions, onOpenMcpGuide }) {
  const { activeTab, setActiveTab, theme, toggleTheme, setIsMobileMenuOpen } = useApp();

  const handleActionClick = () => {
    if (onOpenQuickActions) {
      onOpenQuickActions();
    } else if (onOpenExpenseModal) {
      onOpenExpenseModal();
    }
  };

  const titleMap = {
    dashboard: 'Dashboard',
    'ai-agent': 'Agentic MyMoney (AI Mode)',
    expenses: 'Expenses',
    budgets: 'Budgets & Savings',
    profit: 'Daily Profit Tracker',
    tasks: 'Tasks',
    reports: 'Reports',
    sharing: 'Sharing',
    'audit-log': 'Audit log',
    settings: 'Settings'
  };

  return (
    <header className="bg-white dark:bg-night-raised border-b border-slate-100 dark:border-night-line px-3 md:px-6 py-2.5 md:py-3.5 flex items-center justify-between sticky top-0 z-30 transition-colors duration-200">
      <div className="flex items-center gap-2 md:gap-3 min-w-0">
        {/* Mobile Hamburger Menu */}
        <button
          onClick={() => setIsMobileMenuOpen(true)}
          className="md:hidden p-2 -ml-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-night-control rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-base md:text-xl font-semibold text-slate-900 dark:text-white tracking-tight truncate">
            {titleMap[activeTab] || 'Dashboard'}
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
        {/* New Update: ChatGPT MCP Guide - Desktop only to save mobile space */}
        <button
          onClick={onOpenMcpGuide}
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 rounded-full text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
        >
          <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
          <span>New update</span>
          <span className="text-[10px] bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded-full font-medium">
            MCP
          </span>
        </button>

        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          title="Toggle light / dark theme"
          aria-label="Toggle light or dark theme"
          className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-night-control rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
        </button>

        {/* Primary Action Button */}
        <button
          onClick={handleActionClick}
          className="px-3 md:px-4 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg shadow-sm shadow-emerald-600/20 flex items-center gap-1.5 transition-colors duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span className="hidden sm:inline">Quick action</span>
        </button>
      </div>
    </header>
  );
}
