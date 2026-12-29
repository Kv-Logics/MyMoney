import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { API_BASE, isAppUi, fetchWithAuth, saveSession, clearSession, SESSION_RENEWED } from '../api';
import { clearPending, updateCache, useExpenseSync } from '../expenseSync';
import { localDateStr } from '../pocketMoney';

const AppContext = createContext();

const NO_EXPENSES = [];
const GUEST_TOKEN = 'guest_token_demo';

const VALID_TABS = ['dashboard', 'ai-agent', 'expenses', 'profit', 'budgets', 'tasks', 'reports', 'sharing', 'audit-log', 'settings'];

function getInitialTab() {
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.replace(/^#\/?/, '').trim();
    if (hash && VALID_TABS.includes(hash)) {
      return hash;
    }
    const saved = localStorage.getItem('mymoney_activeTab');
    if (saved && VALID_TABS.includes(saved)) {
      return saved;
    }
  }
  return 'dashboard';
}

// Older versions cached the full user record; drop credential hashes from it.
function loadStoredUser() {
  const stored = JSON.parse(localStorage.getItem('mymoney_user') || 'null');
  if (stored && ('password' in stored || 'api_key_hash' in stored)) {
    delete stored.password;
    delete stored.api_key_hash;
    localStorage.setItem('mymoney_user', JSON.stringify(stored));
  }
  return stored;
}

export function AppProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('mymoney_token') || '');
  const [user, setUser] = useState(loadStoredUser);
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [theme, setTheme] = useState(localStorage.getItem('mymoney_theme') || 'light');
  // Email of the person whose shared expenses are open; null shows your own
  const [activeOwner, setActiveOwner] = useState(null);
  const [sharedView, setSharedView] = useState({ owner: null, status: 'loading', expenses: NO_EXPENSES });

  // Check local cache for instant load
  const cachedDataStr = localStorage.getItem('mymoney_cache');
  const cachedData = cachedDataStr ? JSON.parse(cachedDataStr) : {};
  const isRecentlyAwake = sessionStorage.getItem('isBackendAwake') === 'true';

  // System Design Readiness Enum: 'INITIALIZING' | 'READY' | 'ERROR'
  const [appState, setAppState] = useState(((isRecentlyAwake || isAppUi) && cachedDataStr) ? 'READY' : 'INITIALIZING');
  const [appError, setAppError] = useState(null);

  // Collections
  const [categories, setCategories] = useState(cachedData.categories || [
    { name: 'Food', color: '#ef4444' },
    { name: 'Travel', color: '#10b981' },
    { name: 'Fuel', color: '#6366f1' },
    { name: 'Rent', color: '#8b5cf6' },
    { name: 'Grocery', color: '#10b981' },
    { name: 'Shopping', color: '#ec4899' },
    { name: 'Medical', color: '#14b8a6' },
    { name: 'Utilities', color: '#eab308' },
    { name: 'Miscellaneous', color: '#6b7280' },
    { name: 'Other', color: '#64748b' }
  ]);
  const DEFAULT_PAYMENT_METHODS = ['Cash', 'UPI', 'Credit Card', 'Debit Card', 'Bank Transfer', 'Wallet'];
  const [paymentMethods, setPaymentMethods] = useState(
    cachedData.paymentMethods && cachedData.paymentMethods.length > 0
      ? cachedData.paymentMethods
      : DEFAULT_PAYMENT_METHODS
  );
  const [budgets, setBudgets] = useState(cachedData.budgets || []);
  const [savingsGoals, setSavingsGoals] = useState(cachedData.savingsGoals || []);
  const [dailyProfits, setDailyProfits] = useState(cachedData.dailyProfits || []);
  const [profitSummary, setProfitSummary] = useState(cachedData.profitSummary || { total_profit: 0, profitable_days: 0, loss_days: 0, average_daily_profit: 0 });
  const [tasks, setTasks] = useState(cachedData.tasks || []);
  const [sharingList, setSharingList] = useState(cachedData.sharingList || []);
  const [sharedByList, setSharedByList] = useState(cachedData.sharedByList || []);
  const [auditLogs, setAuditLogs] = useState(cachedData.auditLogs || []);
  const [pocketMoneyData, setPocketMoneyData] = useState(cachedData.pocketMoneyData || {
    deposits: []
  });

  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isServerAwake, setIsServerAwake] = useState(false);
  const { expenses, setExpenses, waitingCount, writes, saveExpense, deleteExpense } = useExpenseSync({
    email: user?.email || '',
    canSend: Boolean(token) && token !== GUEST_TOKEN && !isOffline
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(!localStorage.getItem('mymoney_token'));

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Confirm Modal state
  const [confirmState, setConfirmState] = useState({
    isOpen: false, title: '', message: '', confirmText: 'Confirm', isDanger: true, resolve: null
  });

  const [settings, setSettings] = useState({ currency: '₹', timezone: 'UTC' });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('mymoney_theme', theme);
  }, [theme]);

  // Keep activeTab synced with localStorage AND URL hash so any refresh remains on the exact tab
  useEffect(() => {
    if (activeTab) {
      localStorage.setItem('mymoney_activeTab', activeTab);
      if (window.location.hash !== `#${activeTab}`) {
        window.history.replaceState(null, '', `#${activeTab}`);
      }
    }
  }, [activeTab]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '').trim();
      if (hash && VALID_TABS.includes(hash)) {
        setActiveTab(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Reads the list again if an expense reached the server meanwhile, so it cannot vanish from view
  const fetchExpenses = async (headers) => {
    for (;;) {
      const before = writes.current;
      const res = await fetchWithAuth(`${API_BASE}/expenses`, { headers });
      const list = res.ok ? await res.json() : null;
      if (before === writes.current) return { ok: res.ok, status: res.status, list };
    }
  };

  const loadAllDataInternal = async (authToken = token) => {
    if (authToken === GUEST_TOKEN) {
      const todayStr = localDateStr();
      const mockExpenses = [
        { _id: 'g1', title: 'Groceries & Provisions', amount: 850, category: 'Food', payment_method: 'UPI', date: todayStr },
        { _id: 'g2', title: 'Travel & Metro Card', amount: 200, category: 'Travel', payment_method: 'Cash', date: todayStr }
      ];
      const mockBudgets = [
        { _id: 'gb1', category: 'Overall', amount: 5000, period: 'monthly' }
      ];
      setExpenses(mockExpenses);
      setBudgets(mockBudgets);
      setPocketMoneyData({ deposits: [{ id: 'gp1', amount: 2000, start_date: todayStr, note: 'From Dad' }] });
      setDailyProfits([{ date: todayStr, amount: 350, note: 'Freelance earnings' }]);
      setProfitSummary({ total_profit: 350, profitable_days: 1, loss_days: 0, average_daily_profit: 350 });
      return;
    }

    const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
    
    // Fetch all required data concurrently with individual error safety
    const [expRes, budRes, profRes, profSumRes, tasksRes, auditRes, savRes, shareWithRes, shareByRes, catRes, pmRes, paymRes] = await Promise.all([
      fetchExpenses(headers),
      fetchWithAuth(`${API_BASE}/budgets`, { headers }),
      fetchWithAuth(`${API_BASE}/profit`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/profit/summary`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/tasks`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/audit-logs`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/savings`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/sharing/shared-with`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/sharing/shared-by`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/categories`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/pocket-money`, { headers }).catch(() => ({ ok: false })),
      fetchWithAuth(`${API_BASE}/payment-methods`, { headers }).catch(() => ({ ok: false }))
    ]);

    const newExpenses = expRes.ok && Array.isArray(expRes.list) ? expRes.list : [];
    if (expRes.ok) {
      updateCache(() => newExpenses);
      setExpenses(newExpenses);
    } else if (expRes.status === 401) {
      throw new Error('401 Unauthorized');
    }

    let _budgets = budgets;
    if (budRes && budRes.ok) {
      _budgets = await budRes.json();
      setBudgets(_budgets);
    } else if (budRes && budRes.status === 401) {
      throw new Error('401 Unauthorized');
    }

    let _dailyProfits = dailyProfits;
    if (profRes && profRes.ok) {
      try {
        const profData = await profRes.json();
        _dailyProfits = profData.records || [];
        setDailyProfits(_dailyProfits);
      } catch (e) {
        console.warn('Profit parsing warning:', e);
      }
    }

    let _profitSummary = profitSummary;
    if (profSumRes && profSumRes.ok) {
      try {
        _profitSummary = await profSumRes.json();
        setProfitSummary(_profitSummary);
      } catch (e) {
        console.warn('Profit summary parsing warning:', e);
      }
    }
    
    // Optional endpoints
    const _tasks = tasksRes && tasksRes.ok ? await tasksRes.json() : [];
    if (tasksRes && tasksRes.ok) setTasks(_tasks);

    const _auditLogs = auditRes && auditRes.ok ? await auditRes.json() : [];
    if (auditRes && auditRes.ok) setAuditLogs(_auditLogs);

    const _savingsGoals = savRes && savRes.ok ? await savRes.json() : [];
    if (savRes && savRes.ok) setSavingsGoals(_savingsGoals);

    const _sharingList = shareWithRes && shareWithRes.ok ? await shareWithRes.json() : [];
    if (shareWithRes && shareWithRes.ok) setSharingList(_sharingList);

    const _sharedByList = shareByRes && shareByRes.ok ? await shareByRes.json() : [];
    if (shareByRes && shareByRes.ok) setSharedByList(_sharedByList);

    let _categories = categories;
    if (catRes && catRes.ok) {
      const catData = await catRes.json();
      if (Array.isArray(catData) && catData.length > 0) {
        _categories = catData;
        setCategories(catData);
      }
    }

    let _paymentMethods = (paymentMethods && paymentMethods.length > 0) ? paymentMethods : DEFAULT_PAYMENT_METHODS;
    if (paymRes && paymRes.ok) {
      try {
        const pmData = await paymRes.json();
        if (Array.isArray(pmData) && pmData.length > 0) {
          _paymentMethods = pmData;
          setPaymentMethods(pmData);
        }
      } catch (e) {
        console.warn('Payment methods parsing error:', e);
      }
    }

    let _pocketMoneyData = pocketMoneyData;
    if (pmRes && pmRes.ok) {
      try {
        const pmJson = await pmRes.json();
        if (pmJson && pmJson.summary) {
          _pocketMoneyData = pmJson;
          setPocketMoneyData(pmJson);
        }
      } catch (e) {
        console.warn('Pocket money parsing error:', e);
      }
    }

    const cached = JSON.parse(localStorage.getItem('mymoney_cache') || 'null');
    localStorage.setItem('mymoney_cache', JSON.stringify({
      // Already up to date, and may hold an expense sent since the list was read
      expenses: cached?.expenses || newExpenses,
      budgets: _budgets,
      dailyProfits: _dailyProfits,
      profitSummary: _profitSummary,
      tasks: _tasks,
      auditLogs: _auditLogs,
      savingsGoals: _savingsGoals,
      sharingList: _sharingList,
      sharedByList: _sharedByList,
      categories: _categories,
      paymentMethods: _paymentMethods,
      pocketMoneyData: _pocketMoneyData
    }));
  };

  const startBackendCheckAndInitialization = useCallback(async () => {
    const hasCache = !!localStorage.getItem('mymoney_cache');
    const storedToken = localStorage.getItem('mymoney_token');
    
    // If not logged in yet, allow the login modal to display immediately
    if (!storedToken) {
      setIsAuthModalOpen(true);
      setAppState('READY');
      // Fire a non-blocking background ping to warm up the backend while user types credentials
      fetch(`${API_BASE}/ping`, { cache: 'no-store' }).catch(() => {});
      return;
    }

    // Guest data is local, so there is no server to wait for
    if (storedToken === GUEST_TOKEN) {
      await loadAllDataInternal(storedToken);
      setAppState('READY');
      return;
    }

    // Check if backend was verified awake recently (within 5 minutes, since Render spins down after 15m)
    const awakeTimestamp = parseInt(sessionStorage.getItem('backendAwakeTimestamp') || '0', 10);
    const isRecentlyAwake = Date.now() - awakeTimestamp < 5 * 60 * 1000;

    // The app opens straight on the saved records and brings them up to date behind the scenes
    const showsSaved = isAppUi && hasCache;
    setIsSyncing(true);
    setAppState(prev => {
      if (showsSaved) return 'READY';
      if (prev === 'READY' && isRecentlyAwake && hasCache) return 'READY';
      return 'INITIALIZING';
    });
    setAppError(null);

    const rootUrl = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    // Use /api/ping and /api/status - adblockers block /health!
    const pingEndpoints = [
      `${API_BASE}/ping`,
      `${API_BASE}/status`,
      `${rootUrl}/`
    ];

    let isHealthy = false;
    let attempts = 0;

    if (isRecentlyAwake) {
      isHealthy = true;
    } else {
      // Retry checking until backend responds 200 OK
      while (!isHealthy && attempts < 25) {
        attempts++;
        const targetUrl = pingEndpoints[(attempts - 1) % pingEndpoints.length];
        
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 6000);
          const res = await fetch(targetUrl, { 
            cache: 'no-store',
            signal: controller.signal 
          });
          clearTimeout(timeoutId);

          if (res.ok) {
            isHealthy = true;
            sessionStorage.setItem('backendAwakeTimestamp', Date.now().toString());
            break;
          }
        } catch (e) {
          if (!navigator.onLine) {
            setIsSyncing(false);
            if (showsSaved) return;
            setAppError('You appear to be offline. Please check your internet connection.');
            setAppState('ERROR');
            return;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }

    setIsServerAwake(true);
    sessionStorage.setItem('backendAwakeTimestamp', Date.now().toString());

    try {
      await loadAllDataInternal(storedToken);
      setAppState('READY');
    } catch (e) {
      if (e.message && e.message.includes('401')) {
        console.warn('Session expired (401). Logging out.');
        logout();
        return;
      }
      console.error('Initial data loading failed:', e);
      // If we have cached data, display it instead of hard error screen
      if (hasCache) {
        setAppState('READY');
      } else {
        setAppError('Backend server connection timed out or is warming up. Please check your connection or click Retry.');
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    startBackendCheckAndInitialization();
  }, [startBackendCheckAndInitialization]);

  // Opened without internet: bring everything up to date as soon as it is back
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      if (!isServerAwake) startBackendCheckAndInitialization();
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isServerAwake, startBackendCheckAndInitialization]);

  // --- Real-Time Sync (SSE + App Resume / Tab Focus + Fallback Version Check) ---
  const lastSyncTsRef = useRef(0);
  const syncDebounceRef = useRef(null);

  useEffect(() => {
    if (!token || token === GUEST_TOKEN || !isServerAwake) return;

    let isMounted = true;
    let eventSource = null;
    let appStateListener = null;

    const triggerSilentSync = () => {
      if (syncDebounceRef.current) clearTimeout(syncDebounceRef.current);
      syncDebounceRef.current = setTimeout(async () => {
        if (!isMounted) return;
        try {
          await loadAllDataInternal(token);
        } catch (err) {
          console.debug('Background sync skipped:', err?.message || err);
        }
      }, 300);
    };

    const checkSyncVersion = async () => {
      if (!isMounted || document.visibilityState === 'hidden') return;
      try {
        const res = await fetchWithAuth(`${API_BASE}/sync/version`);
        if (!res.ok) return;
        const { ts } = await res.json();
        if (typeof ts === 'number' && ts > lastSyncTsRef.current) {
          lastSyncTsRef.current = ts;
          triggerSilentSync();
        }
      } catch (err) {
        console.debug('Sync version check skipped:', err?.message || err);
      }
    };

    // 1. Live SSE Stream
    try {
      const streamUrl = `${API_BASE}/sync/stream?token=${encodeURIComponent(token)}`;
      eventSource = new EventSource(streamUrl);
      eventSource.onmessage = (event) => {
        if (!isMounted || !event?.data) return;
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'connected' && typeof payload.ts === 'number') {
            if (lastSyncTsRef.current === 0) {
              lastSyncTsRef.current = payload.ts;
            } else if (payload.ts > lastSyncTsRef.current) {
              lastSyncTsRef.current = payload.ts;
              triggerSilentSync();
            }
          } else if (payload.type === 'data_changed') {
            if (typeof payload.ts === 'number') {
              lastSyncTsRef.current = payload.ts;
            }
            triggerSilentSync();
          }
        } catch (e) {
          // Ignore malformed keepalive/comments
        }
      };
    } catch (err) {
      console.debug('EventSource init failed:', err);
    }

    // 2. Web Tab Focus / Visibility Resume
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkSyncVersion();
      }
    };
    const handleFocus = () => checkSyncVersion();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    // 3. Native Android App Resume (e.g. switching back from ChatGPT app)
    if (Capacitor.isNativePlatform()) {
      import('@capacitor/app').then(({ App }) => {
        if (!isMounted) return;
        App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            checkSyncVersion();
          }
        }).then((listener) => {
          appStateListener = listener;
        });
      }).catch(() => {});
    }

    // 4. Lightweight 30s fallback heartbeat while active
    const fallbackInterval = setInterval(checkSyncVersion, 30000);

    return () => {
      isMounted = false;
      if (syncDebounceRef.current) clearTimeout(syncDebounceRef.current);
      if (eventSource) eventSource.close();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      if (appStateListener && typeof appStateListener.remove === 'function') {
        appStateListener.remove();
      }
      clearInterval(fallbackInterval);
    };
  }, [token, isServerAwake]);

  // Someone else's expenses stay apart from your own, and are never saved on this device
  const loadSharedView = useCallback(async (owner) => {
    const show = (status, items = NO_EXPENSES) => setSharedView((prev) => (
      prev.owner === owner ? { owner, status, expenses: items } : prev
    ));
    setSharedView({ owner, status: 'loading', expenses: NO_EXPENSES });
    try {
      const res = await fetchWithAuth(`${API_BASE}/expenses?owner_email=${encodeURIComponent(owner)}`);
      if (res.ok) show('ready', await res.json());
      else show(res.status === 403 || res.status === 404 ? 'denied' : 'error');
    } catch (err) {
      console.warn('Could not load shared expenses:', err);
      show('error');
    }
  }, []);

  useEffect(() => {
    if (activeOwner) loadSharedView(activeOwner);
  }, [activeOwner, loadSharedView]);

  const tracker = activeOwner && {
    ...(sharedView.owner === activeOwner ? sharedView : { status: 'loading', expenses: NO_EXPENSES }),
    name: sharedByList.find((item) => item.owner_email === activeOwner)?.owner_name || activeOwner,
    retry: () => loadSharedView(activeOwner),
    close: () => setActiveOwner(null)
  };

  const loadAllData = async () => {
    try {
      await loadAllDataInternal(token);
    } catch (e) {
      if (e.message && e.message.includes('401')) {
        logout();
        return;
      }
      console.error('Data refresh failed:', e);
      setAppError('Failed to refresh data. Please try again.');
      setAppState('ERROR');
    }
  };

  useEffect(() => {
    const handleRenewed = (event) => setToken(event.detail);
    window.addEventListener(SESSION_RENEWED, handleRenewed);
    return () => window.removeEventListener(SESSION_RENEWED, handleRenewed);
  }, []);

  const toggleTheme = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'));

  const login = async (userData, userToken, refreshToken) => {
    setUser(userData);
    setToken(userToken);
    saveSession(userToken, refreshToken);
    localStorage.setItem('mymoney_user', JSON.stringify(userData));
    sessionStorage.setItem('backendAwakeTimestamp', Date.now().toString());
    setIsAuthModalOpen(false);
    setAppState('READY');
    setIsServerAwake(userToken !== GUEST_TOKEN);

    try {
      await loadAllDataInternal(userToken);
    } catch (e) {
      if (e.message && e.message.includes('401')) {
        logout();
        return;
      }
      console.warn('Login background data load had issues:', e);
    }
  };

  const logout = ({ forgetWaiting = false } = {}) => {
    if (forgetWaiting && user?.email) clearPending(user.email);
    setUser(null);
    setToken('');
    clearSession();
    localStorage.removeItem('mymoney_user');
    
    setExpenses([]);
    setCategories([]);
    setPaymentMethods(DEFAULT_PAYMENT_METHODS);
    setBudgets([]);
    setSavingsGoals([]);
    setDailyProfits([]);
    setProfitSummary(null);
    setTasks([]);
    setPocketMoneyData({ deposits: [] });
    setSharingList([]);
    setSharedByList([]);
    setActiveOwner(null);
    setSharedView({ owner: null, status: 'loading', expenses: NO_EXPENSES });
    setAuditLogs([]);

    localStorage.removeItem('mymoney_cache');
    sessionStorage.removeItem('isBackendAwake');

    setIsAuthModalOpen(true);
    setAppState('READY');
  };

  const showConfirm = (message, title = 'Confirm Action', confirmText = 'Confirm', isDanger = true) => {
    return new Promise((resolve) => {
      setConfirmState({ isOpen: true, title, message, confirmText, isDanger, resolve });
    });
  };

  const handleConfirmClose = (result) => {
    if (confirmState.resolve) confirmState.resolve(result);
    setConfirmState(prev => ({ ...prev, isOpen: false, resolve: null }));
  };

  const refreshPocketMoney = async () => {
    try {
      const res = await fetchWithAuth(`${API_BASE}/pocket-money`);
      if (res.ok) {
        const data = await res.json();
        setPocketMoneyData(data);
      }
    } catch (e) {
      console.warn('Failed to refresh pocket money:', e);
    }
  };

  return (
    <AppContext.Provider value={{
      appState, setAppState,
      appError, setAppError,
      retryConnection: startBackendCheckAndInitialization,
      token, isGuest: token === GUEST_TOKEN, user, setUser, login, logout,
      activeTab, setActiveTab,
      theme, toggleTheme,
      activeOwner, setActiveOwner, tracker,
      expenses, setExpenses, saveExpense, deleteExpense, waitingCount,
      categories, setCategories,
      paymentMethods, setPaymentMethods,
      budgets, setBudgets,
      pocketMoneyData, setPocketMoneyData, refreshPocketMoney,
      savingsGoals, setSavingsGoals,
      dailyProfits, setDailyProfits,
      profitSummary, setProfitSummary,
      tasks, setTasks,
      sharingList, setSharingList,
      sharedByList, setSharedByList,
      auditLogs, setAuditLogs,
      isOffline,
      isServerAwake, setIsServerAwake, isSyncing,
      isVoiceModalOpen, setIsVoiceModalOpen,
      isAuthModalOpen, setIsAuthModalOpen,
      settings, setSettings,
      showConfirm, confirmState, handleConfirmClose,
      isMobileMenuOpen, setIsMobileMenuOpen,
      loadAllData
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
