import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { API_BASE, fetchWithAuth } from '../api';
import AppDownloadBanner from './AppDownloadBanner';
import CategoryIcon, { categoryStyle } from './CategoryIcon';
import AnimatedAmount from './AnimatedAmount';
import {
  Calendar,
  Info,
  Home,
  PlusCircle,
  TrendingUp,
  Plus,
  Target,
  X,
  CheckSquare,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Zap,
  PieChart,
  Shield,
  Users,
  Search,
  RefreshCw,
  Gift,
  Clock,
  Inbox,
  Trash2
} from 'lucide-react';

export default function Dashboard({ onOpenExpenseModal, onOpenProfitModal }) {
  const {
    user,
    expenses,
    budgets,
    setBudgets,
    pocketMoneyData,
    refreshPocketMoney,
    dailyProfits,
    profitSummary,
    settings,
    setActiveTab
  } = useApp();

  const isAdmin = user && (user.email === 'keerthivasan.220722@gmail.com' || user.email === 'a.keerthivasan7676@gmail.com');
  const [dashboardView, setDashboardView] = useState('user'); // 'user' | 'admin'
  const [selectedDay, setSelectedDay] = useState(null);
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [catMonthOffset, setCatMonthOffset] = useState(0);

  // Pocket Money Box states
  const [isAllowanceModalOpen, setIsAllowanceModalOpen] = useState(false);
  const [isBoxHistoryOpen, setIsBoxHistoryOpen] = useState(false);
  const [allowanceInput, setAllowanceInput] = useState('');
  const [allowanceStartDate, setAllowanceStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [allowanceNote, setAllowanceNote] = useState('From Dad');
  const [isSavingAllowance, setIsSavingAllowance] = useState(false);

  // Admin stats & users state
  const [adminStats, setAdminStats] = useState(null);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminUserSearch, setAdminUserSearch] = useState('');

  const loadAdminData = async () => {
    if (!isAdmin) return;
    setAdminLoading(true);
    try {
      const [statsRes, usersRes] = await Promise.all([
        fetchWithAuth(`${API_BASE}/auth/admin/stats`),
        fetchWithAuth(`${API_BASE}/auth/admin/users`)
      ]);
      if (statsRes.ok) {
        setAdminStats(await statsRes.json());
      }
      if (usersRes.ok) {
        const uData = await usersRes.json();
        setAdminUsers(Array.isArray(uData) ? uData : []);
      }
    } catch (e) {
      console.error('Error fetching admin data:', e);
    } finally {
      setAdminLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin && dashboardView === 'admin') {
      loadAdminData();
    }
  }, [isAdmin, dashboardView]);

  // Summary math
  const d = new Date();
  const pad = (n) => n.toString().padStart(2, '0');
  const todayStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const currentMonthStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

  const nonRentExpenses = expenses.filter(e => e.category && e.category.toLowerCase() !== 'rent');
  const currentMonthExpenses = nonRentExpenses.filter(e => e.date && e.date.startsWith(currentMonthStr));
  const monthTotal = currentMonthExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  const todayTotal = nonRentExpenses
    .filter(e => e.date === todayStr)
    .reduce((sum, e) => sum + (e.amount || 0), 0);

  const todayCount = nonRentExpenses.filter(e => e.date === todayStr).length;

  const rentExpensesList = expenses.filter(e => e.category && e.category.toLowerCase() === 'rent' && e.date && e.date.startsWith(currentMonthStr));
  const rentTotal = rentExpensesList.reduce((sum, e) => sum + (e.amount || 0), 0);

  const allCurrentMonthExpenses = expenses.filter(e => e.date && e.date.startsWith(currentMonthStr));
  const totalAllMonthSpent = allCurrentMonthExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  const overallBudget = budgets.find(b => b.category === 'Overall');
  const budgetAmount = overallBudget ? overallBudget.amount : 0;
  const remainingBudget = budgetAmount - totalAllMonthSpent;
  const isOverBudget = overallBudget && remainingBudget < 0;
  const budgetUsedPct = overallBudget ? Math.round((totalAllMonthSpent / (budgetAmount || 1)) * 100) : 0;

  const todayProfitRecord = (dailyProfits || []).find(p => p.date === todayStr);
  const todayProfit = todayProfitRecord ? todayProfitRecord.amount : 0;

  // Pocket Money Box Data
  const pmSummary = pocketMoneyData?.summary || {
    available_balance: 0,
    total_active_deposited: 0,
    total_waiting_deposited: 0,
    total_spent: 0,
    active_count: 0,
    waiting_count: 0
  };
  const pmDeposits = pocketMoneyData?.deposits || [];
  const hasBoxData = pmDeposits.length > 0;

  // Weekly Pocket Money / Allowance from Parents Math (Fallback for legacy budget)
  const weeklyAllowanceBudget = budgets.find(b => b.category === 'Weekly Allowance' || b.category === 'Pocket Money');
  const dayOfWeek = (d.getDay() + 6) % 7; // 0 = Mon, 6 = Sun
  const mondayDate = new Date(d);
  mondayDate.setDate(d.getDate() - dayOfWeek);
  const mondayStr = `${mondayDate.getFullYear()}-${pad(mondayDate.getMonth() + 1)}-${pad(mondayDate.getDate())}`;

  const currentWeekExpenses = nonRentExpenses.filter(e => e.date && e.date >= mondayStr && e.date <= todayStr);
  const currentWeekSpent = currentWeekExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  const activeAllowanceAmount = hasBoxData ? pmSummary.total_active_deposited : (weeklyAllowanceBudget ? weeklyAllowanceBudget.amount : 0);
  const activeSpentAmount = hasBoxData ? pmSummary.total_spent : currentWeekSpent;
  const remainingAllowance = hasBoxData ? pmSummary.available_balance : (activeAllowanceAmount - activeSpentAmount);
  const isAllowanceOver = remainingAllowance < 0;
  const waitingAllowanceAmount = pmSummary.total_waiting_deposited || 0;
  const daysRemainingInWeek = Math.max(1, 7 - dayOfWeek);
  const safeDailyAllowanceSpend = remainingAllowance > 0 ? Math.round(remainingAllowance / daysRemainingInWeek) : 0;
  const allowanceUsedPct = activeAllowanceAmount > 0 ? Math.round((activeSpentAmount / activeAllowanceAmount) * 100) : 0;

  const handleSaveAllowance = async (e) => {
    e.preventDefault();
    if (!allowanceInput || isNaN(parseFloat(allowanceInput))) return;
    setIsSavingAllowance(true);
    try {
      const res = await fetchWithAuth(`${API_BASE}/pocket-money`, {
        method: 'POST',
        body: JSON.stringify({
          amount: parseFloat(allowanceInput),
          start_date: allowanceStartDate || new Date().toISOString().split('T')[0],
          note: allowanceNote || 'From Parent'
        })
      });
      if (res.ok) {
        setIsAllowanceModalOpen(false);
        setAllowanceInput('');
        if (refreshPocketMoney) await refreshPocketMoney();
        const bRes = await fetchWithAuth(`${API_BASE}/budgets`);
        if (bRes.ok && setBudgets) {
          setBudgets(await bRes.json());
        }
      }
    } catch (err) {
      console.error('Error saving pocket money:', err);
    } finally {
      setIsSavingAllowance(false);
    }
  };

  const handleDeletePocketMoney = async (depositId) => {
    try {
      const res = await fetchWithAuth(`${API_BASE}/pocket-money/${depositId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        if (refreshPocketMoney) await refreshPocketMoney();
      }
    } catch (err) {
      console.error('Error deleting pocket money:', err);
    }
  };

  // Category Breakdown Navigation Math (Navigable Month)
  const targetCatDate = new Date(d.getFullYear(), d.getMonth() + catMonthOffset, 1);
  const targetCatMonthStr = `${targetCatDate.getFullYear()}-${pad(targetCatDate.getMonth() + 1)}`;
  const catMonthName = targetCatDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  const catMonthLabel = catMonthOffset === 0
    ? `This Month (${catMonthName})`
    : catMonthOffset === -1
    ? `Last Month (${catMonthName})`
    : catMonthName;

  const breakdownExpenses = nonRentExpenses.filter(e => e.date && e.date.startsWith(targetCatMonthStr));
  const breakdownTotal = breakdownExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  // Category Breakdown Math
  const categoryTotals = {};
  breakdownExpenses.forEach(e => {
    categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
  });

  // Chart tokens — keep in sync with tailwind.config.js `chart.1..8`
  const CHART_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#14b8a6', '#6366f1', '#ef4444'];
  const usedColors = new Set();
  const categoryBreakdown = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, amt]) => {
      // Two slices never share a colour, even for custom categories
      const own = categoryStyle(cat).color;
      const color = usedColors.has(own) ? (CHART_COLORS.find(c => !usedColors.has(c)) || own) : own;
      usedColors.add(color);
      return {
        name: cat,
        amount: amt,
        pct: breakdownTotal > 0 ? Math.round((amt / breakdownTotal) * 100) : 0,
        color
      };
    });

  // Selected Category Drilldown Math
  const selectedCategoryExpenses = selectedCategory
    ? breakdownExpenses
        .filter(e => e.category === selectedCategory.name)
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    : [];
  const selectedCategoryMax = selectedCategoryExpenses.reduce((max, e) => Math.max(max, e.amount || 0), 0);

  let currentAngle = 0;
  const dynamicCircles = categoryBreakdown.map(c => {
    const dashLength = (c.pct / 100) * 251.2;
    const isHovered = hoveredCategory && hoveredCategory.name === c.name;
    const isSelected = selectedCategory && selectedCategory.name === c.name;
    const isAnyActive = hoveredCategory !== null || selectedCategory !== null;

    const circle = (
      <circle
        key={c.name}
        cx="50" cy="50" r="40"
        fill="transparent"
        stroke={c.color}
        strokeWidth={isHovered || isSelected ? "13" : "10"}
        strokeDasharray={`${dashLength} 251.2`}
        strokeDashoffset="0"
        transform={`rotate(${currentAngle} 50 50)`}
        onMouseEnter={() => setHoveredCategory(c)}
        onMouseLeave={() => setHoveredCategory(null)}
        onClick={() => setSelectedCategory(selectedCategory?.name === c.name ? null : c)}
        className={`arc-draw transition-[stroke-width,opacity] duration-300 ease-out cursor-pointer ${
          isHovered || isSelected
            ? 'opacity-100 drop-shadow-md'
            : isAnyActive
            ? 'opacity-40 hover:opacity-100'
            : 'opacity-100 hover:opacity-90'
        }`}
      />
    );
    currentAngle += (c.pct / 100) * 360;
    return circle;
  });

  // Last 7 days for the main card, always ending today
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (6 - i));
    const dateStr = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
    return {
      dateStr,
      label: day.toLocaleDateString('en-US', { weekday: 'narrow' }),
      sum: nonRentExpenses.filter(e => e.date === dateStr).reduce((acc, e) => acc + (e.amount || 0), 0)
    };
  });
  const last7Max = Math.max(1, ...last7Days.map(day => day.sum));

  const recentExpenses = [...expenses]
    .sort((x, y) => (y.date || '').localeCompare(x.date || ''))
    .slice(0, 5);

  // Daily Spending Trend Math (7 Days shifted by weekOffset)
  const chartData = [];
  let maxDailyAmount = 0;
  let weekTotal = 0;
  
  const anchorDate = new Date();
  anchorDate.setDate(anchorDate.getDate() + (weekOffset * 7));

  for (let i = 6; i >= 0; i--) {
    const d = new Date(anchorDate);
    d.setDate(d.getDate() - i);
    const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    
    const dayExpenses = nonRentExpenses.filter(e => e.date === dateStr);
    const sum = dayExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);
    
    if (sum > maxDailyAmount) maxDailyAmount = sum;
    weekTotal += sum;
    
    chartData.push({ dateStr, dayName, sum, expenses: dayExpenses });
  }

  const firstChartDay = chartData[0] ? `${chartData[0].dateStr.slice(8, 10)}/${chartData[0].dateStr.slice(5, 7)}` : '';
  const lastChartDay = chartData[6] ? `${chartData[6].dateStr.slice(8, 10)}/${chartData[6].dateStr.slice(5, 7)}` : '';
  const weekLabel = weekOffset === 0
    ? `This Week – ${firstChartDay} - ${lastChartDay}`
    : weekOffset === -1
    ? `Last Week – ${firstChartDay} - ${lastChartDay}`
    : `${firstChartDay} - ${lastChartDay}`;

  return (
    <div className="space-y-6">
      {/* Web-only: surface the latest Android APK release for download */}
      <AppDownloadBanner />

      {/* Admin Switcher Bar (if admin) */}
      {isAdmin && (
        <div className="flex items-center justify-between bg-white dark:bg-night-raised border border-border-subtle dark:border-night-line rounded-card px-4 py-2.5">
          <span className="text-xs font-medium text-content-muted dark:text-slate-400">View mode</span>
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-night-control/80 p-0.5 rounded-lg">
            <button
              onClick={() => setDashboardView('user')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors duration-150 ${
                dashboardView === 'user'
                  ? 'bg-white dark:bg-night-active text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
              }`}
            >
              Personal
            </button>
            <button
              onClick={() => setDashboardView('admin')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors duration-150 ${
                dashboardView === 'admin'
                  ? 'bg-white dark:bg-night-active text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
              }`}
            >
              Admin
            </button>
          </div>
        </div>
      )}

      {(!isAdmin || dashboardView === 'user') ? (
        <>
          {/* Executive Stat Cards: Month (hero on mobile), Week, Daywise, Budget Remaining */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {/* 1. Month spending, with the last 7 days underneath on phones */}
            <div className="rounded-card bg-forest dark:bg-forest-deep dark:ring-1 dark:ring-inset dark:ring-white/10 text-white p-5 flex flex-col justify-between gap-5 lg:gap-3">
              <div>
                <p className="text-xs font-medium text-white/70">
                  Spent in {new Date().toLocaleString('default', { month: 'long' })}
                </p>
                <h3 className="text-[2.5rem] lg:text-2xl leading-none font-bold tracking-tight tabular-nums mt-2">
                  <AnimatedAmount id="month" value={monthTotal} prefix={settings.currency} />
                </h3>
                {overallBudget && (
                  <p className="text-xs text-white/70 mt-2 tabular-nums">
                    {isOverBudget ? 'Over' : `${budgetUsedPct}% of`} your {settings.currency}{budgetAmount.toLocaleString()} budget
                  </p>
                )}
              </div>
              <div className="lg:hidden flex items-end gap-2 h-20" aria-hidden="true">
                {last7Days.map((day, i) => (
                  <div key={day.dateStr} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5">
                    <div
                      className={`bar-up w-full rounded-md ${day.sum === 0 ? 'bg-white/15' : i === 6 ? 'bg-forest-amber' : 'bg-forest-mint'}`}
                      style={{ height: `${day.sum === 0 ? 6 : Math.max(12, (day.sum / last7Max) * 100)}%`, animationDelay: `${i * 45}ms` }}
                    />
                    <span className={`text-[11px] leading-none ${i === 6 ? 'text-white font-semibold' : 'text-white/60'}`}>{day.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Secondary stats: 3-up row on mobile, dissolve into the 4-col grid at lg */}
            <div className="stagger grid grid-cols-3 gap-2.5 lg:contents">
              {/* 2. Week Spending */}
              <div className="app-card stat-card !p-3 sm:!p-5 flex flex-col justify-between gap-2 sm:gap-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] sm:text-xs font-medium text-content-muted dark:text-slate-400">This week</span>
                  <div className="icon-chip w-7 h-7 shrink-0 bg-[#2f7de1] text-white">
                    <TrendingUp className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <h3 className="text-lg sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight tabular-nums">
                    <AnimatedAmount id="week" value={currentWeekSpent} prefix={settings.currency} />
                  </h3>
                  <p className="text-[11px] sm:text-xs text-content-muted dark:text-slate-500 mt-1">
                    Current week
                  </p>
                </div>
              </div>

              {/* 3. Daywise (Today's Spending) */}
              <div className="app-card stat-card !p-3 sm:!p-5 flex flex-col justify-between gap-2 sm:gap-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] sm:text-xs font-medium text-content-muted dark:text-slate-400">Today</span>
                  <div className="icon-chip w-7 h-7 shrink-0 bg-[#f2603c] text-white">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <h3 className="text-lg sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight tabular-nums">
                    <AnimatedAmount id="today" value={todayTotal} prefix={settings.currency} />
                  </h3>
                  <p className="text-[11px] sm:text-xs text-content-muted dark:text-slate-500 mt-1">
                    {todayCount} {todayCount === 1 ? 'entry' : 'entries'}
                  </p>
                </div>
              </div>

              {/* 4. Budget Remaining / Monthly Rent */}
              <div className="app-card stat-card !p-3 sm:!p-5 flex flex-col justify-between gap-2 sm:gap-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] sm:text-xs font-medium text-content-muted dark:text-slate-400">
                    {overallBudget ? 'Budget left' : 'Rent'}
                  </span>
                  <div className={`icon-chip w-7 h-7 shrink-0 ${overallBudget && isOverBudget ? 'bg-rose-600 text-white' : 'bg-[#7c5cd6] text-white'}`}>
                    {overallBudget ? <Target className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
                  </div>
                </div>
                <div>
                  <h3 className={`text-lg sm:text-2xl font-semibold tracking-tight tabular-nums ${overallBudget && isOverBudget ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                    {overallBudget
                      ? (isOverBudget ? `-${settings.currency}${Math.abs(remainingBudget).toLocaleString()}` : `${settings.currency}${remainingBudget.toLocaleString()}`)
                      : `${settings.currency}${rentTotal.toLocaleString()}`}
                  </h3>
                  {overallBudget ? (
                    <div className="mt-2">
                      <div className="h-1 w-full rounded-full bg-slate-100 dark:bg-night-control overflow-hidden">
                        <div
                          className={`bar-right h-full rounded-full transition-all duration-500 ease-out ${isOverBudget ? 'bg-rose-500' : budgetUsedPct > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          style={{ width: `${Math.min(100, budgetUsedPct)}%` }}
                        ></div>
                      </div>
                      <p className="text-[11px] sm:text-xs text-content-muted dark:text-slate-500 mt-1.5 tabular-nums">{Math.round(budgetUsedPct)}% used</p>
                    </div>
                  ) : (
                    <p className="text-[11px] sm:text-xs text-content-muted dark:text-slate-500 mt-1">Monthly</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Latest entries */}
          {recentExpenses.length > 0 && (
            <div className="app-card !pb-2 lg:hidden">
              <div className="flex items-center justify-between">
                <h3 className="section-title">Recent</h3>
                <button type="button" onClick={() => setActiveTab('expenses')} className="min-h-[44px] -my-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  See all
                </button>
              </div>
              <ul className="stagger mt-2">
                {recentExpenses.map(e => (
                  <li key={e.id || e._id} className="flex items-center gap-3 py-2.5">
                    <CategoryIcon name={e.category} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{e.title}</p>
                      <p className="text-xs text-content-muted dark:text-slate-400 truncate">{e.category} · {e.payment_method || 'Cash'}</p>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                      {settings.currency}{Number(e.amount || 0).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Category Breakdown Donut */}
            <div className="app-card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
                  <PieChart className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                  <span>Category breakdown</span>
                </h3>
                <span className="text-xs px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium rounded-md tabular-nums">
                  {settings.currency}{breakdownTotal.toLocaleString()}
                </span>
              </div>

              {/* Category Month Navigation Switcher */}
              <div className="flex items-center justify-between mb-4 border-y border-border-subtle dark:border-night-line/80 py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setHoveredCategory(null);
                    setSelectedCategory(null);
                    setCatMonthOffset((prev) => prev - 1);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors duration-150 rounded-md hover:bg-slate-100 dark:hover:bg-night-control/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                  title="Previous month"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {catMonthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (catMonthOffset < 0) {
                      setHoveredCategory(null);
                      setSelectedCategory(null);
                      setCatMonthOffset((prev) => Math.min(0, prev + 1));
                    }
                  }}
                  disabled={catMonthOffset >= 0}
                  className={`p-1 transition-colors duration-150 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                    catMonthOffset >= 0
                      ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-night-control/60'
                  }`}
                  title={catMonthOffset >= 0 ? 'Current month' : 'Next month'}
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
                <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" fill="transparent" className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="10" />
                    {dynamicCircles}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2 transition-all duration-300">
                    {hoveredCategory || selectedCategory ? (
                      <>
                        <span
                          className="text-[11px] font-medium block transition-colors duration-200 truncate max-w-[100px]"
                          style={{ color: (hoveredCategory || selectedCategory).color }}
                        >
                          {(hoveredCategory || selectedCategory).name}
                        </span>
                        <span className="text-lg font-semibold text-slate-900 dark:text-white leading-tight tabular-nums">
                          {settings.currency}{(hoveredCategory || selectedCategory).amount.toLocaleString()}
                        </span>
                        <span className="text-[11px] text-content-muted dark:text-slate-500 mt-0.5 tabular-nums">
                          {(hoveredCategory || selectedCategory).pct}% of total
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[11px] text-content-muted dark:text-slate-500 block">
                          Total spent
                        </span>
                        <span className="text-lg font-semibold text-slate-900 dark:text-white leading-tight tabular-nums">
                          {settings.currency}{breakdownTotal.toLocaleString()}
                        </span>
                        <span className="text-[11px] text-content-muted dark:text-slate-500 mt-0.5">
                          {categoryBreakdown.length} {categoryBreakdown.length === 1 ? 'category' : 'categories'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-1 w-full sm:flex-1 sm:min-w-[180px] sm:max-w-[260px]">
                  {categoryBreakdown.length === 0 ? (
                    <div className="text-center py-6 px-4 text-xs text-slate-400 bg-slate-50 dark:bg-night-control/40 rounded-xl border border-dashed border-slate-200 dark:border-night-active">
                      <p className="font-semibold text-slate-500 dark:text-slate-400">No expenses this month</p>
                      <p className="text-[11px] mt-1 text-slate-400">Click &larr; to view previous months.</p>
                    </div>
                  ) : (
                    categoryBreakdown.map(c => {
                      const isHovered = hoveredCategory && hoveredCategory.name === c.name;
                      const isSelected = selectedCategory && selectedCategory.name === c.name;
                      return (
                        <div
                          key={c.name}
                          onMouseEnter={() => setHoveredCategory(c)}
                          onMouseLeave={() => setHoveredCategory(null)}
                          onClick={() => setSelectedCategory(selectedCategory?.name === c.name ? null : c)}
                          className={`flex items-center justify-between text-sm sm:text-xs px-2 py-1.5 rounded-lg transition-colors duration-150 cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : isHovered
                              ? 'bg-slate-50 dark:bg-night-control/60'
                              : 'hover:bg-slate-50 dark:hover:bg-night-control/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 pr-2">
                            <CategoryIcon name={c.name} className="w-8 h-8 !rounded-lg" />
                            <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                              {c.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 text-right tabular-nums">
                            <span className="font-medium text-slate-900 dark:text-white">
                              {settings.currency}{c.amount.toLocaleString()}
                            </span>
                            <span className="text-[11px] text-content-muted dark:text-slate-500">
                              {c.pct}%
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Daily Spending Trend Bar Chart OR Selected Category Drilldown */}
            {!selectedCategory ? (
              <div className="app-card">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
                    <TrendingUp className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                    <span>Daily spending trend</span>
                  </h3>
                  <span className="text-xs px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium rounded-md tabular-nums">
                    {settings.currency}{weekTotal.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between mb-4 border-y border-border-subtle dark:border-night-line/80 py-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDay(null);
                      setWeekOffset((prev) => prev - 1);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors duration-150 rounded-md hover:bg-slate-100 dark:hover:bg-night-control/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                    title="Previous week"
                    aria-label="Previous week"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {weekLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (weekOffset < 0) {
                        setSelectedDay(null);
                        setWeekOffset((prev) => Math.min(0, prev + 1));
                      }
                    }}
                    disabled={weekOffset >= 0}
                    className={`p-1 transition-colors duration-150 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      weekOffset >= 0
                        ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-night-control/60'
                    }`}
                    title={weekOffset >= 0 ? 'Current week' : 'Next week'}
                    aria-label="Next week"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Bar graph */}
                <div className="h-44 flex items-end justify-between px-2 gap-3 pt-4">
                  {chartData.map((item) => {
                    const heightPct = maxDailyAmount === 0 ? 5 : Math.max(5, (item.sum / maxDailyAmount) * 100);
                    const isSelected = selectedDay === item.dateStr;
                    return (
                      <div key={item.dateStr} className="flex-1 h-full flex flex-col items-center justify-end gap-2 group cursor-pointer" onClick={() => setSelectedDay(isSelected ? null : item.dateStr)}>
                        <div
                          key={weekOffset}
                          className={`bar-up relative w-full rounded-md transition-colors duration-150 flex items-end justify-center ${isSelected ? 'bg-amber-500' : item.sum > 0 ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-slate-200 dark:bg-night-control'}`}
                          style={{ height: `${heightPct}%` }}
                        >
                          <div className="absolute -top-8 bg-slate-900 dark:bg-night-active text-white text-[10px] font-medium px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10 shadow-md tabular-nums">
                            {settings.currency}{item.sum.toLocaleString()}
                          </div>
                        </div>
                        <span className={`text-[11px] ${isSelected ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-content-muted dark:text-slate-500'}`}>{item.dayName}</span>
                      </div>
                    );
                  })}
                </div>

                {selectedDay && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-night-line">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-white mb-3">
                      Expenses for {chartData.find(d => d.dateStr === selectedDay)?.dateStr}
                    </h4>
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {chartData.find(d => d.dateStr === selectedDay)?.expenses.length > 0 ? (
                        chartData.find(d => d.dateStr === selectedDay).expenses.map(e => (
                          <div key={e.id || e._id} className="flex justify-between items-center text-xs bg-slate-50 dark:bg-night-control/40 p-2.5 rounded-lg border border-slate-100 dark:border-night-active">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">{e.title}</span>
                              <span className="text-[9px] text-slate-400">{e.category}</span>
                            </div>
                            <span className="font-bold text-slate-800 dark:text-white">{settings.currency}{e.amount.toLocaleString()}</span>
                          </div>
                        ))
                      ) : (
                        <p className="text-[10px] text-slate-400 text-center py-4 bg-slate-50 dark:bg-night-control/40 rounded-lg">No expenses recorded for this day.</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Comparison Badges */}
                <div className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-border-subtle dark:border-night-line text-xs">
                  <div>
                    <span className="text-[11px] text-content-muted dark:text-slate-500 block">Month avg / day</span>
                    <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                      {settings.currency}{Math.round(monthTotal / (new Date().getDate() || 1)).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-content-muted dark:text-slate-500 block">Highest day</span>
                    <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                      {settings.currency}{maxDailyAmount.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* Selected Category Drilldown Card */
              <div className="app-card flex flex-col justify-between">
                <div>
                  {/* Category Header */}
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-border-subtle dark:border-night-line">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CategoryIcon name={selectedCategory.name} className="w-9 h-9" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight truncate">
                          {selectedCategory.name}
                        </h3>
                        <span className="text-[11px] text-content-muted dark:text-slate-500 block tabular-nums">
                          {catMonthLabel} &bull; {selectedCategory.pct}% of monthly spend
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium rounded-md tabular-nums shrink-0">
                        {settings.currency}{selectedCategory.amount.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-night-control/60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                        title="Close and return to daily spending trend"
                        aria-label="Close"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Summary Metric Pills */}
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    <div className="bg-slate-50 dark:bg-night-control border border-border-subtle dark:border-night-active p-2.5 rounded-lg text-center">
                      <span className="text-[11px] font-medium text-content-muted dark:text-slate-500 block">Entries</span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                        {selectedCategoryExpenses.length}
                      </span>
                    </div>
                    <div className="bg-slate-50 dark:bg-night-control border border-border-subtle dark:border-night-active p-2.5 rounded-lg text-center">
                      <span className="text-[11px] font-medium text-content-muted dark:text-slate-500 block">Avg / txn</span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                        {settings.currency}{Math.round(selectedCategory.amount / (selectedCategoryExpenses.length || 1)).toLocaleString()}
                      </span>
                    </div>
                    <div className="bg-slate-50 dark:bg-night-control border border-border-subtle dark:border-night-active p-2.5 rounded-lg text-center">
                      <span className="text-[11px] font-medium text-content-muted dark:text-slate-500 block">Highest</span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                        {settings.currency}{selectedCategoryMax.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Expenses List for this category */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 tracking-tight">
                        Expenses log
                      </h4>
                      <span className="text-[11px] text-content-muted dark:text-slate-500 font-medium tabular-nums">
                        {selectedCategoryExpenses.length} {selectedCategoryExpenses.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {selectedCategoryExpenses.length > 0 ? (
                        selectedCategoryExpenses.map((e) => {
                          const expDate = e.date ? new Date(e.date + 'T00:00:00') : null;
                          const formattedDate = expDate
                            ? expDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', weekday: 'short' })
                            : e.date;
                          return (
                            <div
                              key={e.id || e._id}
                              className="flex items-center justify-between text-xs bg-slate-50 dark:bg-night-control/40 p-2.5 rounded-lg border border-border-subtle dark:border-night-line/80 hover:bg-slate-100/70 dark:hover:bg-night-control transition-colors duration-150"
                            >
                              <div className="min-w-0 pr-3">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-slate-800 dark:text-white truncate">
                                    {e.title || 'Untitled expense'}
                                  </span>
                                  {e.payment_method && (
                                    <span className="text-[10px] px-1.5 py-0.5 bg-slate-200/70 dark:bg-night-active text-slate-600 dark:text-slate-300 font-medium rounded shrink-0">
                                      {e.payment_method}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-content-muted dark:text-slate-500 mt-0.5">
                                  <span className="font-medium tabular-nums">{formattedDate}</span>
                                  {e.description && (
                                    <>
                                      <span>&bull;</span>
                                      <span className="truncate max-w-[150px]">{e.description}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <span className="font-semibold text-slate-900 dark:text-white shrink-0 text-sm tabular-nums">
                                {settings.currency}{Number(e.amount || 0).toLocaleString()}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-content-muted dark:text-slate-500 text-center py-6 bg-slate-50 dark:bg-night-control/40 rounded-lg">
                          No transactions found for this category in this month.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Back button */}
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="w-full mt-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-slate-100 dark:bg-night-control hover:bg-slate-200/70 dark:hover:bg-night-active/70 rounded-lg transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to daily spending trend</span>
                </button>
              </div>
            )}
          </div>

        </>
      ) : (
        /* System Admin View */
        <div className="space-y-6">
          <div className="app-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="section-title">
                  <Shield className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                  <span>Platform administration overview</span>
                </h3>
                <p className="section-description">
                  Real-time database metrics and registered platform accounts.
                </p>
              </div>
              <button
                onClick={loadAdminData}
                disabled={adminLoading}
                className="px-3 py-1.5 bg-slate-100 dark:bg-night-control hover:bg-slate-200 dark:hover:bg-night-active text-slate-700 dark:text-slate-300 font-medium text-xs rounded-lg flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${adminLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-slate-50 dark:bg-night-control rounded-xl border border-border-subtle dark:border-night-active">
                <span className="text-xs text-content-muted dark:text-slate-400 font-medium">Total users</span>
                <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {adminStats?.total_users ?? adminUsers.length} <span className="text-sm font-normal text-content-muted dark:text-slate-500">accounts</span>
                </p>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-night-control rounded-xl border border-border-subtle dark:border-night-active">
                <span className="text-xs text-content-muted dark:text-slate-400 font-medium">Platform transactions</span>
                <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {adminStats?.total_expenses ?? '…'} <span className="text-sm font-normal text-content-muted dark:text-slate-500">expenses</span>
                </p>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-night-control rounded-xl border border-border-subtle dark:border-night-active">
                <span className="text-xs text-content-muted dark:text-slate-400 font-medium">Total spend tracked</span>
                <p className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  {settings.currency}{(adminStats?.total_amount ?? 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {/* Registered Users Table Card */}
          <div className="app-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="section-title">
                  <Users className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                  <span>Registered users ({adminUsers.length})</span>
                </h3>
                <p className="section-description">
                  User accounts and names registered on the platform.
                </p>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search name or email…"
                  value={adminUserSearch}
                  onChange={(e) => setAdminUserSearch(e.target.value)}
                  className="form-input-sm !pl-8 w-full sm:w-64"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle dark:border-night-line text-content-muted dark:text-slate-500 font-medium">
                    <th className="pb-3 font-medium">User name</th>
                    <th className="pb-3 font-medium">Email address</th>
                    <th className="pb-3 font-medium">Role</th>
                    <th className="pb-3 font-medium">Account ID</th>
                    <th className="pb-3 font-medium text-right">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle dark:divide-night-line">
                  {adminUsers
                    .filter((u) => {
                      if (!adminUserSearch) return true;
                      const q = adminUserSearch.toLowerCase();
                      return (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
                    })
                    .map((u) => {
                      const isMe = (u.email || '').toLowerCase() === (user?.email || '').toLowerCase();
                      const isUserAdmin = (u.email || '').toLowerCase() === 'keerthivasan.220722@gmail.com' || (u.email || '').toLowerCase() === 'a.keerthivasan7676@gmail.com';
                      return (
                        <tr key={u.id || u._id} className="hover:bg-slate-50 dark:hover:bg-night-control/40 transition-colors duration-150">
                          <td className="py-3 font-medium text-slate-800 dark:text-white">
                            <span className="inline-flex items-center gap-2">
                              <span>{u.name || 'Anonymous user'}</span>
                              {isMe && (
                                <span className="text-[10px] bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded font-medium">
                                  You
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="py-3 text-slate-600 dark:text-slate-300 font-mono text-[11px]">{u.email}</td>
                          <td className="py-3">
                            {isUserAdmin ? (
                              <span className="text-[10px] bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 font-medium px-2 py-0.5 rounded-full">
                                Super admin
                              </span>
                            ) : (
                              <span className="text-[10px] bg-slate-100 dark:bg-night-control text-slate-500 font-medium px-2 py-0.5 rounded-full">
                                User
                              </span>
                            )}
                          </td>
                          <td className="py-3 font-mono text-[10px] text-slate-400 tabular-nums">{u.id || u._id}</td>
                          <td className="py-3 text-right text-content-muted dark:text-slate-500 tabular-nums">
                            {u.created_at ? new Date(u.created_at).toLocaleDateString() : 'Active'}
                          </td>
                        </tr>
                      );
                    })}
                  {adminUsers.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-content-muted dark:text-slate-500">
                        {adminLoading ? 'Loading users from database…' : 'No users found'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add Pocket Money Modal */}
      {isAllowanceModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" onClick={() => setIsAllowanceModalOpen(false)}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="glass-modal w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 border border-slate-200 dark:border-night-line shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="section-title !text-base">
                <Gift className="w-5 h-5 text-indigo-500" />
                <span>Add pocket money</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAllowanceModalOpen(false)}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors duration-150 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-night-control/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-content-muted dark:text-slate-400">
              Deposit pocket money into your box. Choose the date from which this money should be utilized.
            </p>
            <form onSubmit={handleSaveAllowance} className="space-y-3.5">
              <div>
                <label className="form-label">
                  Amount ({settings.currency})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  required
                  placeholder="e.g. 1000"
                  value={allowanceInput}
                  onChange={(e) => setAllowanceInput(e.target.value)}
                  className="form-input tabular-nums"
                />
              </div>

              <div>
                <label className="form-label">
                  Utilize from date
                </label>
                <input
                  type="date"
                  required
                  value={allowanceStartDate}
                  onChange={(e) => setAllowanceStartDate(e.target.value)}
                  className="form-input tabular-nums"
                />
                <p className="text-[11px] mt-1.5">
                  {allowanceStartDate === todayStr ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Active today — starts deducting from today's expenses.</span>
                  ) : allowanceStartDate < todayStr ? (
                    <span className="text-indigo-600 dark:text-indigo-400 font-medium">Past date — immediately deducts expenses incurred since {allowanceStartDate}.</span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">Future date — sits in the box as waiting until {allowanceStartDate}.</span>
                  )}
                </p>
              </div>

              <div>
                <label className="form-label">
                  Note / source
                </label>
                <input
                  type="text"
                  placeholder="e.g. From Dad, Festival allowance"
                  value={allowanceNote}
                  onChange={(e) => setAllowanceNote(e.target.value)}
                  className="form-input"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingAllowance}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium text-xs rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
              >
                {isSavingAllowance ? 'Depositing…' : 'Deposit to pocket money box'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Pocket Money Box History Modal */}
      {isBoxHistoryOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" onClick={() => setIsBoxHistoryOpen(false)}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="glass-modal w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 border border-slate-200 dark:border-night-line shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Inbox className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
                  Pocket money box history
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsBoxHistoryOpen(false)}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors duration-150 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-night-control/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick summary header inside modal */}
            <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-night-control p-3 rounded-xl border border-border-subtle dark:border-night-active text-center">
              <div>
                <span className="text-[11px] font-medium text-content-muted dark:text-slate-500 block">Active</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  {settings.currency}{activeAllowanceAmount.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-medium text-content-muted dark:text-slate-500 block">Spent</span>
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {settings.currency}{activeSpentAmount.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-medium text-content-muted dark:text-slate-500 block">Available</span>
                <span className={`text-sm font-semibold tabular-nums ${isAllowanceOver ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {isAllowanceOver ? `-${settings.currency}${Math.abs(remainingAllowance).toLocaleString()}` : `${settings.currency}${remainingAllowance.toLocaleString()}`}
                </span>
              </div>
            </div>

            <div className="overflow-y-auto space-y-2.5 flex-1 pr-1">
              {pmDeposits.length === 0 ? (
                <div className="text-center py-6 text-xs text-content-muted dark:text-slate-500">
                  No pocket money deposits recorded yet.
                </div>
              ) : (
                pmDeposits.map((dep) => {
                  const isWaiting = dep.start_date > todayStr;
                  return (
                    <div
                      key={dep._id || dep.id}
                      className="p-3 bg-white dark:bg-night-control border border-border-subtle dark:border-night-active rounded-xl flex items-center justify-between gap-3 hover:border-indigo-400/50 transition-colors duration-150"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                            {settings.currency}{Number(dep.amount).toLocaleString()}
                          </span>
                          <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                            isWaiting
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          }`}>
                            {isWaiting ? <Clock className="w-2.5 h-2.5" /> : <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>}
                            {isWaiting ? 'Waiting' : 'Active'}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {dep.note || 'From parent'}
                        </p>
                        <p className="text-[11px] text-content-muted dark:text-slate-500">
                          Utilize from: <strong className="text-slate-600 dark:text-slate-300 font-medium tabular-nums">{dep.start_date}</strong>
                        </p>
                      </div>

                      <button
                        onClick={() => handleDeletePocketMoney(dep._id || dep.id)}
                        title="Delete deposit"
                        aria-label="Delete deposit"
                        className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <button
              onClick={() => {
                setIsBoxHistoryOpen(false);
                setAllowanceInput('');
                setAllowanceStartDate(new Date().toISOString().split('T')[0]);
                setAllowanceNote('From Dad');
                setIsAllowanceModalOpen(true);
              }}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-lg transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
            >
              <Plus className="w-4 h-4" /> Add another deposit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
