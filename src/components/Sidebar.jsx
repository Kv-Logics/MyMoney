import React from 'react';
import { LayoutDashboard, ReceiptText, LogOut, X, Shield, Users, ArrowLeft, Smartphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ADMINS, NAV_GROUPS } from '../navigation';

const MAIN_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'expenses', label: 'Expenses', icon: ReceiptText }
];

function Item({ icon: Icon, label, isCurrent, as: Tag = 'button', ...props }) {
  return (
    <Tag
      {...(Tag === 'button' ? { type: 'button' } : {})}
      aria-current={isCurrent ? 'page' : undefined}
      className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-left text-base transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 md:min-h-[36px] md:text-sm ${
        isCurrent
          ? 'bg-emerald-50 font-medium text-emerald-800 dark:bg-night-control dark:text-emerald-300'
          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-night-control'
      }`}
      {...props}
    >
      <Icon className={`h-5 w-5 shrink-0 md:h-[18px] md:w-[18px] ${isCurrent ? '' : 'text-slate-500 dark:text-slate-400'}`} strokeWidth={1.75} aria-hidden="true" />
      <span className="min-w-0 truncate">{label}</span>
    </Tag>
  );
}

function Group({ title, children }) {
  return (
    <div>
      <h2 className="px-3 pb-1 text-xs font-medium text-content-muted dark:text-slate-400">{title}</h2>
      {children}
    </div>
  );
}

export default function Sidebar() {
  const { activeTab, setActiveTab, user, logout, isMobileMenuOpen, setIsMobileMenuOpen, sharedByList, activeOwner, setActiveOwner } = useApp();

  const open = (tab) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };
  const openTracker = (email) => {
    setActiveOwner(email);
    open('expenses');
  };
  const renderItem = ({ id, label, icon }) => (
    <Item key={id} icon={icon} label={label} isCurrent={activeTab === id} onClick={() => open(id)} />
  );

  return (
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-[84%] max-w-xs shrink-0 flex-col border-r border-border-subtle bg-white pt-[env(safe-area-inset-top)] transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] dark:border-night-line dark:bg-night-raised md:visible md:relative md:w-60 md:translate-x-0 ${isMobileMenuOpen ? 'translate-x-0' : 'invisible -translate-x-full'}`}>
      <div className="flex shrink-0 items-center gap-3 px-5 py-4">
        <img src="/favicon.svg" alt="" className="h-8 w-8" />
        <span className="flex-1 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">MyMoney</span>
        <button type="button" onClick={() => setIsMobileMenuOpen(false)} aria-label="Close menu" className="icon-btn -mr-2 md:!hidden">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Main" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-2 pb-4 pt-1">
        <div>{MAIN_ITEMS.map(renderItem)}</div>
        {NAV_GROUPS.map(({ title, items }) => <Group key={title} title={title}>{items.map(renderItem)}</Group>)}
        {sharedByList?.length > 0 && (
          <Group title="Shared with you">
            {activeOwner && <Item icon={ArrowLeft} label="Back to my own expenses" onClick={() => openTracker(null)} />}
            {sharedByList.map((item) => (
              <Item
                key={item._id || item.id}
                icon={Users}
                label={item.owner_name || item.owner_email}
                isCurrent={activeOwner === item.owner_email}
                onClick={() => openTracker(item.owner_email)}
              />
            ))}
          </Group>
        )}
        <Item as="a" href="/download" icon={Smartphone} label="Download the app" />
        {ADMINS.includes(user?.email?.trim().toLowerCase()) && <Item as="a" href="/sadmin" icon={Shield} label="Admin portal" />}
      </nav>

      <div className="flex shrink-0 items-center gap-2 border-t border-border-subtle py-3 pl-5 pr-3 dark:border-night-line">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{user?.name || 'Your account'}</p>
          {user?.email && <p className="truncate text-xs text-content-muted dark:text-slate-400">{user.email}</p>}
        </div>
        <button type="button" onClick={logout} aria-label="Log out" title="Log out" className="icon-btn shrink-0">
          <LogOut className="h-5 w-5 md:h-[18px] md:w-[18px]" />
        </button>
      </div>
    </aside>
  );
}
