import React, { useState, useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import MobileBottomNav from './components/MobileBottomNav';
import Dashboard from './components/Dashboard';
import VoiceAgentPage from './components/VoiceAgentPage';
import Expenses from './components/Expenses';
import BudgetsAndSavings from './components/BudgetsAndSavings';
import ProfitTracker from './components/ProfitTracker';
import TasksPage from './components/TasksPage';
import ReportsPage from './components/ReportsPage';
import SharingPage from './components/SharingPage';
import AuditLogPage from './components/AuditLogPage';
import SettingsPage from './components/SettingsPage';
import ServerWakeupOverlay from './components/ServerWakeupOverlay';
import ConfirmModal from './components/ConfirmModal';
import AuthModal from './components/AuthModal';
import ProfitModal from './components/ProfitModal';
import McpGuideModal from './components/McpGuideModal';
import ExpenseModal from './components/ExpenseModal';
import QuickActionModal from './components/QuickActionModal';
import PocketMoneyModal from './components/PocketMoneyModal';
import PocketMoneyHistory from './components/PocketMoneyHistory';
import AutoUpdateChecker from './components/AutoUpdateChecker';
import ResetPasswordStandalone from './components/ResetPasswordStandalone';
import SuperAdminPage from './components/SuperAdminPage';
import { initCapacitor, updateNativeStatusBar } from './native/capacitor';

function MainContent() {
  const { activeTab, setActiveTab, isMobileMenuOpen, setIsMobileMenuOpen, theme } = useApp();
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseModalData, setExpenseModalData] = useState(null);
  const [isProfitModalOpen, setIsProfitModalOpen] = useState(false);
  const [profitModalData, setProfitModalData] = useState(null);
  const [isMcpModalOpen, setIsMcpModalOpen] = useState(false);
  const [isQuickActionOpen, setIsQuickActionOpen] = useState(false);
  // null when closed, {} for a new deposit, { deposit } when editing one
  const [pocketMoneyForm, setPocketMoneyForm] = useState(null);
  const [isPocketMoneyHistoryOpen, setIsPocketMoneyHistoryOpen] = useState(false);

  useEffect(() => {
    initCapacitor({
      theme,
      onBackPress: () => {
        if (isQuickActionOpen) {
          setIsQuickActionOpen(false);
          return true;
        }
        if (pocketMoneyForm) {
          setPocketMoneyForm(null);
          return true;
        }
        if (isPocketMoneyHistoryOpen) {
          setIsPocketMoneyHistoryOpen(false);
          return true;
        }
        if (isExpenseModalOpen) {
          setIsExpenseModalOpen(false);
          return true;
        }
        if (isProfitModalOpen) {
          setIsProfitModalOpen(false);
          return true;
        }
        if (isMcpModalOpen) {
          setIsMcpModalOpen(false);
          return true;
        }
        if (isMobileMenuOpen) {
          setIsMobileMenuOpen(false);
          return true;
        }
        if (activeTab !== 'dashboard') {
          setActiveTab('dashboard');
          return true;
        }
        return false;
      }
    });
  }, [theme, isQuickActionOpen, pocketMoneyForm, isPocketMoneyHistoryOpen, isExpenseModalOpen, isProfitModalOpen, isMcpModalOpen, isMobileMenuOpen, activeTab]);

  const mainRef = useRef(null);
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [activeTab]);

  useEffect(() => {
    updateNativeStatusBar(theme);
  }, [theme]);

  const handleOpenExpenseModal = (data = null) => {
    setExpenseModalData(data);
    setIsExpenseModalOpen(true);
  };

  const handleOpenProfitModal = (data = null) => {
    setProfitModalData(data);
    setIsProfitModalOpen(true);
  };

  const handleSelectQuickAction = (actionId) => {
    if (actionId === 'expense') {
      handleOpenExpenseModal(null);
    } else if (actionId === 'profit') {
      handleOpenProfitModal(null);
    } else if (actionId === 'pocket-money') {
      setPocketMoneyForm({});
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-night transition-colors duration-200">
      {/* Server Wakeup Particle Loading Animation */}
      <ServerWakeupOverlay />

      {/* Auto Update Checker From GitHub Releases */}
      <AutoUpdateChecker />

      {/* Mobile Sidebar Backdrop */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar />

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header 
          onOpenExpenseModal={() => handleOpenExpenseModal(null)}
          onOpenQuickActions={() => setIsQuickActionOpen(true)}
          onOpenMcpGuide={() => setIsMcpModalOpen(true)}
        />

        <main ref={mainRef} className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6">
          <div key={activeTab} className="page-enter space-y-4 md:space-y-6">
          {activeTab === 'dashboard' && (
            <Dashboard
              onOpenPocketMoneyModal={() => setPocketMoneyForm({})}
              onOpenPocketMoneyHistory={() => setIsPocketMoneyHistoryOpen(true)}
            />
          )}

          {activeTab === 'ai-agent' && <VoiceAgentPage />}

          {activeTab === 'expenses' && (
            <Expenses
              onOpenExpenseModal={handleOpenExpenseModal}
            />
          )}

          {activeTab === 'profit' && (
            <ProfitTracker
              onOpenProfitModal={handleOpenProfitModal}
            />
          )}

          {activeTab === 'budgets' && <BudgetsAndSavings />}
          {activeTab === 'tasks' && <TasksPage />}
          {activeTab === 'reports' && <ReportsPage />}
          {activeTab === 'sharing' && <SharingPage />}
          {activeTab === 'audit-log' && <AuditLogPage />}
          {activeTab === 'settings' && <SettingsPage />}
          </div>
        </main>

        {/* Clean Mobile Bottom Navigation Bar with authentic ChatGPT button */}
        <MobileBottomNav />
      </div>

      {/* Quick Action Sheet Modal (1. Add Expense, 2. Record Profit, 3. Pocket Money) */}
      <QuickActionModal
        isOpen={isQuickActionOpen}
        onClose={() => setIsQuickActionOpen(false)}
        onSelectAction={handleSelectQuickAction}
      />

      {isPocketMoneyHistoryOpen && (
        <PocketMoneyHistory
          onClose={() => setIsPocketMoneyHistoryOpen(false)}
          onAdd={() => setPocketMoneyForm({})}
          onEdit={(deposit) => setPocketMoneyForm({ deposit })}
        />
      )}
      {pocketMoneyForm && (
        <PocketMoneyModal deposit={pocketMoneyForm.deposit} onClose={() => setPocketMoneyForm(null)} />
      )}

      {/* Custom Confirmation & Reusable Dialog Modals */}
      <ConfirmModal />
      <AuthModal />
      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setExpenseModalData(null);
        }}
        initialData={expenseModalData}
      />
      <ProfitModal 
        isOpen={isProfitModalOpen} 
        onClose={() => {
          setIsProfitModalOpen(false);
          setProfitModalData(null);
        }}
        initialData={profitModalData}
      />
      <McpGuideModal 
        isOpen={isMcpModalOpen} 
        onClose={() => setIsMcpModalOpen(false)} 
      />
    </div>
  );
}

export default function App() {
  const path = window.location.pathname.toLowerCase();

  if (path === '/reset-pass') {
    return (
      <AppProvider>
        <ResetPasswordStandalone />
        <AuthModal />
      </AppProvider>
    );
  }

  if (path === '/sadmin' || path === '/admin') {
    return (
      <AppProvider>
        <SuperAdminPage />
      </AppProvider>
    );
  }

  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}
