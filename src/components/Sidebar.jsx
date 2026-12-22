import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  LayoutDashboard,
  Bot,
  DollarSign,
  PieChart,
  TrendingUp,
  CheckSquare,
  FileText,
  Users,
  Activity,
  Settings,
  LogOut,
  Wallet,
  X,
  Shield
} from 'lucide-react';

export default function Sidebar() {
  const { activeTab, setActiveTab, user, logout, isMobileMenuOpen, setIsMobileMenuOpen, sharedByList, activeOwner, setActiveOwner } = useApp();

  const [showAdvanced, setShowAdvanced] = useState(() => {
    return activeTab === 'settings' || activeTab === 'budgets' || localStorage.getItem('mymoney_showAdvanced') === 'true';
  });

  useEffect(() => {
    if (activeTab === 'settings' || activeTab === 'budgets') {
      setShowAdvanced(true);
    }
  }, [activeTab]);

  const toggleAdvanced = () => {
    setShowAdvanced(prev => {
      const next = !prev;
      localStorage.setItem('mymoney_showAdvanced', String(next));
      return next;
    });
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ai-agent', label: 'AI Mode', icon: Bot, badge: 'VOICE', badgeColor: 'bg-purple-100 text-purple-600 border-purple-200' },
    { id: 'expenses', label: 'Expenses', icon: DollarSign },
    { id: 'profit', label: 'Profit Tracker', icon: TrendingUp, badge: 'ISOLATED', badgeColor: 'bg-amber-100 text-amber-700 border-amber-300' },
    { id: 'tasks', label: 'Task Manager', icon: CheckSquare },
    { id: 'reports', label: 'Reports', icon: FileText },
    { id: 'sharing', label: 'Family Sharing', icon: Users },
    { id: 'audit-log', label: 'Audit Log', icon: Activity },
    { id: 'budgets', label: 'Budgets & Savings', icon: PieChart, advanced: true },
    { id: 'settings', label: 'Settings', icon: Settings, advanced: true }
  ];

  return (
    <aside className={`fixed inset-y-0 left-0 z-50 w-full md:w-60 bg-white dark:bg-night-raised border-r border-slate-100 dark:border-night-line flex flex-col justify-between p-4 shrink-0 transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} overflow-y-auto`}>
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2 py-1">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/30">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg text-slate-800 dark:text-white tracking-tight">MyMoney</h1>
            </div>
          </div>
          <button 
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-night-control rounded-xl transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Handle */}
        <div className="px-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
          {user?.name || 'kv'}
        </div>

        {/* Navigation list */}
        <nav className="space-y-1">
          {navItems.filter(item => showAdvanced || !item.advanced).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-medium text-xs transition-all ${
                  isActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-night-control hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-gradient-to-b from-emerald-400 to-emerald-600"></span>}
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-500' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          
          <button
            onClick={toggleAdvanced}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 mt-2 rounded-xl font-medium text-[10px] text-slate-400 hover:bg-slate-50 dark:hover:bg-night-control hover:text-slate-600 dark:hover:text-slate-300 transition-all uppercase tracking-wider border border-dashed border-slate-200 dark:border-night-line"
          >
            {showAdvanced ? "Hide Advanced" : "Show Advanced Options"}
          </button>
        </nav>
      </div>

      {/* Footer & Shared Section */}
      <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-night-line">
        <div className="px-2">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-2">
            SHARED WITH ME
          </span>
          {sharedByList && sharedByList.length > 0 ? (
            <div className="space-y-1 mb-2">
              {sharedByList.map(item => (
                <button
                  key={item._id || item.id}
                  onClick={() => {
                    setActiveOwner(item.owner_email);
                    setActiveTab('expenses');
                  }}
                  className={`w-full text-left px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-between transition ${
                    activeOwner === item.owner_email
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-night-control'
                  }`}
                >
                  <span className="truncate">{item.owner_name || item.owner_email}</span>
                  <span className="text-[9px] bg-slate-100 dark:bg-night-control px-1 rounded">View</span>
                </button>
              ))}
              {activeOwner && (
                <button
                  onClick={() => setActiveOwner(null)}
                  className="w-full text-center text-[10px] text-emerald-600 font-bold hover:underline py-1"
                >
                  Back to My Personal Tracker
                </button>
              )}
            </div>
          ) : (
            <span className="text-[10px] text-slate-400 italic block mb-2">No shared trackers</span>
          )}
          {['keerthivasan.220722@gmail.com', 'a.keerthivasan7676@gmail.com'].includes(user?.email?.trim().toLowerCase()) && (
            <a
              href="/sadmin"
              className="w-full flex items-center gap-2 px-2 py-1.5 mb-1.5 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded-lg font-bold border border-emerald-200 dark:border-emerald-800 transition"
            >
              <Shield className="w-4 h-4" />
              <span>Super Admin Portal</span>
            </a>
          )}
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg font-semibold transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>

        <div className="px-2 flex items-center justify-between text-[11px] text-slate-400">
          <span className="font-semibold tracking-wide">MyMoney</span>
          <span className="font-mono bg-slate-100 dark:bg-night-control px-2 py-0.5 rounded text-[10px] font-bold text-slate-500 dark:text-slate-400">
            v2.4.0
          </span>
        </div>
      </div>
    </aside>
  );
}
