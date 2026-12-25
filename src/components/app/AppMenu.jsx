import React from 'react';
import { Users, Moon, Shield, LogOut, ChevronRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ADMINS, NAV_GROUPS } from '../../navigation';
import { useAppUpdate } from '../../native/appUpdate';

const rowClass = 'flex min-h-[56px] w-full items-center gap-4 px-5 py-2 text-left text-base active:bg-slate-100 dark:active:bg-night-control';

function Group({ title, children }) {
  return (
    <section className="border-t border-border-subtle py-3 dark:border-night-line">
      <h2 className="px-5 py-2 text-sm font-medium text-content-muted dark:text-slate-400">{title}</h2>
      {children}
    </section>
  );
}

function Row({ icon: Icon, label, hint, isCurrent, end, ...props }) {
  return (
    <button type="button" aria-current={isCurrent ? 'page' : undefined} className={`${rowClass} ${isCurrent ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-900 dark:text-white'}`} {...props}>
      <Icon className={`h-6 w-6 shrink-0 ${isCurrent ? '' : 'text-slate-500 dark:text-slate-400'}`} strokeWidth={1.75} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block break-words">{label}</span>
        {hint && <span className="block text-sm text-content-muted dark:text-slate-400">{hint}</span>}
      </span>
      {end}
    </button>
  );
}

// Fills the space above the bottom bar, so the bar stays in reach
export default function AppMenu() {
  const {
    activeTab, setActiveTab, user, logout, theme, toggleTheme, showConfirm,
    isMobileMenuOpen, setIsMobileMenuOpen, sharedByList, activeOwner, setActiveOwner
  } = useApp();
  const { installed } = useAppUpdate();
  if (!isMobileMenuOpen) return null;

  const open = (tab) => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };
  const openTracker = (email) => {
    setActiveOwner(email);
    open('expenses');
  };
  const handleLogout = async () => {
    const isSure = await showConfirm('Your records stay saved. You will need to log in again.', 'Log out?', 'Log out');
    if (!isSure) return;
    setIsMobileMenuOpen(false);
    logout();
  };
  const isDark = theme === 'dark';

  return (
    <div className="page-enter absolute inset-0 z-30 overflow-y-auto bg-white dark:bg-night" role="dialog" aria-label="Menu">
      <h1 className="px-5 pt-5 text-2xl font-semibold text-slate-900 dark:text-white">Menu</h1>
      <button type="button" onClick={() => open('settings')} className={`${rowClass} mb-2 mt-1`}>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium text-slate-900 dark:text-white">{user?.name || 'Your account'}</span>
          <span className="block truncate text-sm text-content-muted dark:text-slate-400">{user?.email || 'Trying without an account'}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
      </button>

      {sharedByList?.length > 0 && (
        <Group title="Shared with you">
          {activeOwner && <Row icon={ChevronRight} label="Back to my own expenses" onClick={() => openTracker(null)} />}
          {sharedByList.map((item) => (
            <Row
              key={item._id || item.id}
              icon={Users}
              label={item.owner_name || item.owner_email}
              isCurrent={activeOwner === item.owner_email}
              onClick={() => openTracker(item.owner_email)}
            />
          ))}
        </Group>
      )}

      {NAV_GROUPS.map(({ title, items }) => (
        <Group key={title} title={title}>
          {items.map(({ id, ...item }) => <Row key={id} {...item} isCurrent={activeTab === id} onClick={() => open(id)} />)}
          {title === 'App' && (
            <>
              <Row
                icon={Moon}
                label="Dark theme"
                role="switch"
                aria-checked={isDark}
                onClick={toggleTheme}
                end={(
                  <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-200 ${isDark ? 'bg-emerald-600' : 'bg-slate-400'}`}>
                    <span className={`h-5 w-5 rounded-full bg-white transition-transform duration-200 ${isDark ? 'translate-x-5' : ''}`} />
                  </span>
                )}
              />
              {ADMINS.includes(user?.email?.trim().toLowerCase()) && (
                <Row icon={Shield} label="Admin portal" onClick={() => { window.location.href = '/sadmin'; }} />
              )}
              <Row icon={LogOut} label="Log out" onClick={handleLogout} />
            </>
          )}
        </Group>
      ))}
      {installed && <p className="px-5 pb-6 pt-1 text-sm text-content-muted dark:text-slate-400">MyMoney {installed}</p>}
    </div>
  );
}
