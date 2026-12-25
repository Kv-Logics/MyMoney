import React from 'react';
import { useApp } from '../context/AppContext';
import { LayoutDashboard, DollarSign, TrendingUp, Menu, Sparkles, ExternalLink } from 'lucide-react';
import { CHATGPT_LOGO, openChatGPT } from '../chatgpt';

export default function MobileBottomNav() {
  const { activeTab, setActiveTab, setIsMobileMenuOpen } = useApp();

  const markerSlot = { dashboard: 0, expenses: 1, profit: 3 }[activeTab];

  return (
    <nav className="md:hidden sticky bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-night/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-night-line px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-colors duration-200">
      <div className="relative flex items-stretch justify-around max-w-lg mx-auto">
        <span
          aria-hidden="true"
          className={`absolute -top-[5px] left-0 w-1/5 flex justify-center transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${markerSlot === undefined ? 'opacity-0' : 'opacity-100'}`}
          style={{ transform: `translateX(${(markerSlot ?? 4) * 100}%)` }}
        >
          <span className={`h-[3px] w-8 rounded-b-full transition-colors duration-300 ${activeTab === 'profit' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
        </span>
        {/* 1. Overview */}
        <button
          onClick={() => setActiveTab('dashboard')}
          aria-current={activeTab === 'dashboard' ? 'page' : undefined}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
            activeTab === 'dashboard'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <LayoutDashboard className={`w-[22px] h-[22px] ${activeTab === 'dashboard' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className={`text-[11px] tracking-tight ${activeTab === 'dashboard' ? 'font-semibold' : 'font-medium'}`}>Overview</span>
        </button>

        {/* 2. Expenses */}
        <button
          onClick={() => setActiveTab('expenses')}
          aria-current={activeTab === 'expenses' ? 'page' : undefined}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
            activeTab === 'expenses'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <DollarSign className={`w-[22px] h-[22px] ${activeTab === 'expenses' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className={`text-[11px] tracking-tight ${activeTab === 'expenses' ? 'font-semibold' : 'font-medium'}`}>Expenses</span>
        </button>

        {/* 3. ChatGPT Button (Official Real Logo & Direct Link) */}
        <button
          onClick={openChatGPT}
          className="flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg group transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          aria-label="Open ChatGPT"
          title="Open ChatGPT"
        >
          <div className="w-8 h-8 rounded-xl bg-[#10a37f] text-white flex items-center justify-center shadow-sm shadow-[#10a37f]/30 group-active:scale-95 transition-transform duration-150">
            {/* Authentic OpenAI ChatGPT Logo */}
            <svg
              role="img"
              viewBox="0 0 24 24"
              className="w-4 h-4 fill-white"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d={CHATGPT_LOGO}/>
            </svg>
          </div>
          <span className="text-[11px] tracking-tight font-semibold text-[#10a37f] dark:text-[#2dd4bf]">
            ChatGPT
          </span>
        </button>

        {/* 4. Profit */}
        <button
          onClick={() => setActiveTab('profit')}
          aria-current={activeTab === 'profit' ? 'page' : undefined}
          className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 ${
            activeTab === 'profit'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <TrendingUp className={`w-[22px] h-[22px] ${activeTab === 'profit' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className={`text-[11px] tracking-tight ${activeTab === 'profit' ? 'font-semibold' : 'font-medium'}`}>Profit</span>
        </button>

        {/* 5. Menu */}
        <button
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Open more menu"
          className="flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          <Menu className="w-[22px] h-[22px] stroke-2" />
          <span className="text-[11px] tracking-tight font-medium">More</span>
        </button>
      </div>
    </nav>
  );
}
