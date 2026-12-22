import React from 'react';
import { useApp } from '../context/AppContext';
import { LayoutDashboard, DollarSign, TrendingUp, Menu, Sparkles, ExternalLink } from 'lucide-react';
import { AppLauncher } from '@capacitor/app-launcher';

export default function MobileBottomNav() {
  const { activeTab, setActiveTab, setIsMobileMenuOpen } = useApp();

  const handleOpenChatGPT = async () => {
    // Prioritize launching the official native ChatGPT Android App over web
    try {
      // 1. Try opening official ChatGPT Android package
      const canOpenPackage = await AppLauncher.canOpenUrl({ url: 'com.openai.chatgpt' });
      if (canOpenPackage?.value) {
        await AppLauncher.openUrl({ url: 'com.openai.chatgpt' });
        return;
      }
    } catch (err) {
      console.debug('ChatGPT package check:', err);
    }

    try {
      // 2. Try opening via chatgpt:// native URL scheme
      const canOpenScheme = await AppLauncher.canOpenUrl({ url: 'chatgpt://' });
      if (canOpenScheme?.value) {
        await AppLauncher.openUrl({ url: 'chatgpt://' });
        return;
      }
    } catch (err) {
      console.debug('ChatGPT scheme check:', err);
    }

    // 3. Attempt direct native launch before falling back
    try {
      await AppLauncher.openUrl({ url: 'chatgpt://' });
      return;
    } catch (err) {
      console.debug('Direct scheme launch failed, falling back:', err);
    }

    // 4. Fallback if ChatGPT native app is not installed on this device
    window.open('https://chatgpt.com', '_blank', 'noopener,noreferrer');
  };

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
          onClick={handleOpenChatGPT}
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
              <path d="M22.282 9.821a6 6 0 0 0-.516-4.91a6.05 6.05 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a6 6 0 0 0-3.998 2.9a6.05 6.05 0 0 0 .743 7.097a5.98 5.98 0 0 0 .51 4.911a6.05 6.05 0 0 0 6.515 2.9A6 6 0 0 0 13.26 24a6.06 6.06 0 0 0 5.772-4.206a6.06 6.06 0 0 0 3.997-2.9a6.06 6.06 0 0 0-.747-7.073M13.26 22.43a4.48 4.48 0 0 1-2.876-1.04l.141-.081l4.779-2.758a.8.8 0 0 0 .392-.681v-6.737l2.02 1.168a.07.07 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494M3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085l4.783 2.759a.77.77 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646M2.34 7.896a4.5 4.5 0 0 1 2.366-1.973V11.6a.77.77 0 0 0 .388.677l5.815 3.354l-2.02 1.168a.08.08 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.08.08 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667m2.01-3.023l-.141-.085l-4.774-2.782a.78.78 0 0 0-.785 0L9.409 9.23V6.897a.07.07 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.8.8 0 0 0-.393.681zm1.097-2.365l2.602-1.5l2.607 1.5v2.999l-2.597 1.5l-2.607-1.5Z"/>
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
