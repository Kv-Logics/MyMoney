import React, { useState, useEffect } from 'react';
import { localDateStr } from '../pocketMoney';
import { useApp } from '../context/AppContext';
import { API_BASE, fetchWithAuth } from '../api';
import { Download, Play, RefreshCw, FileText, Calendar } from 'lucide-react';

export default function ReportsPage() {
  const { settings, expenses: allExpenses } = useApp();

  const getDefaultDates = () => {
    const now = new Date();
    const firstDay = localDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
    const today = localDateStr(now);
    return { firstDay, today };
  };

  const { firstDay: initialStart, today: initialEnd } = getDefaultDates();
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [reportData, setReportData] = useState(null);

  const runReport = async (start = startDate, end = endDate) => {
    setLoading(true);
    try {
      const res = await fetchWithAuth(`${API_BASE}/reports?start_date=${start}&end_date=${end}`);
      if (res.ok) {
        const data = await res.json();
        setReportData(data);
      } else {
        calculateLocalReport(start, end);
      }
    } catch (err) {
      console.warn('API report call error, using local computation:', err);
      calculateLocalReport(start, end);
    } finally {
      setLoading(false);
    }
  };

  const calculateLocalReport = (start, end) => {
    const filtered = allExpenses.filter(e => e.date && e.date >= start && e.date <= end && (e.category || '').toLowerCase() !== 'rent');
    const total = filtered.reduce((sum, e) => sum + (e.amount || 0), 0);
    const count = filtered.length;

    const d1 = new Date(start);
    const d2 = new Date(end);
    const diffDays = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1);
    const avgPerTxn = count > 0 ? Number((total / count).toFixed(2)) : 0;
    const dailyAvg = Number((total / diffDays).toFixed(2));

    const catTotals = {};
    filtered.forEach(e => {
      const c = e.category || 'Other';
      catTotals[c] = (catTotals[c] || 0) + (e.amount || 0);
    });

    const highestCat = Object.keys(catTotals).length > 0 ? Object.keys(catTotals).reduce((a, b) => catTotals[a] > catTotals[b] ? a : b) : 'None';
    const lowestCat = Object.keys(catTotals).length > 0 ? Object.keys(catTotals).reduce((a, b) => catTotals[a] < catTotals[b] ? a : b) : 'None';

    setReportData({
      start_date: start,
      end_date: end,
      total_expense: total,
      average_expense: avgPerTxn,
      average_per_transaction: avgPerTxn,
      daily_average_expense: dailyAvg,
      days_in_period: diffDays,
      transaction_count: count,
      highest_spending_category: highestCat,
      highest_spending_category_amount: catTotals[highestCat] || 0,
      lowest_spending_category: lowestCat,
      lowest_spending_category_amount: catTotals[lowestCat] || 0,
      expenses: filtered
    });
  };

  useEffect(() => {
    runReport(initialStart, initialEnd);
  }, [allExpenses]);

  const handleDownloadCsv = async () => {
    setDownloading(true);
    try {
      const res = await fetchWithAuth(`${API_BASE}/reports/export?format=csv&start_date=${startDate}&end_date=${endDate}`);
      let csvText = '';
      let filename = `expenses_${startDate}_to_${endDate}.csv`;

      if (res.ok) {
        const data = await res.json();
        csvText = data.content || '';
        if (data.filename) filename = data.filename;
      }

      if (!csvText) {
        const rows = (reportData?.expenses || allExpenses.filter(e => e.date >= startDate && e.date <= endDate)).map(e => {
          const desc = (e.description || '').replace(/"/g, '""');
          return `"${e.date}","${(e.title || '').replace(/"/g, '""')}","${e.category || ''}","${e.payment_method || 'Cash'}",${e.amount},"${desc}"`;
        });
        csvText = "Date,Title,Category,Payment Method,Amount,Description\n" + rows.join("\n");
      }

      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading CSV:', err);
    } finally {
      setDownloading(false);
    }
  };

  const reportExpenses = reportData?.expenses || [];
  const totalExpense = reportData?.total_expense ?? 0;
  const avgPerTxn = reportData?.average_per_transaction ?? reportData?.average_expense ?? 0;
  const dailyAvg = reportData?.daily_average_expense ?? (totalExpense && reportData?.days_in_period ? Number((totalExpense / reportData.days_in_period).toFixed(2)) : 0);
  const txnCount = reportData?.transaction_count ?? reportExpenses.length;
  const highestCat = reportData?.highest_spending_category || 'None';
  const highestAmount = reportData?.highest_spending_category_amount || 0;
  const lowestCat = reportData?.lowest_spending_category || 'None';
  const lowestAmount = reportData?.lowest_spending_category_amount || 0;

  const fmt = (n) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });

  return (
    <div className="space-y-6">
      {/* Date Range Selection */}
      <section className="app-card">
        <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line">
          <h3 className="section-title">
            <Calendar className="w-4 h-4 text-slate-400 dark:text-slate-500" />
            <span>Select date range</span>
          </h3>
          <p className="section-description">Pick a period to summarize and export expenses.</p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="form-label">Start date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="form-input tabular-nums"
            />
          </div>

          <div>
            <label className="form-label">End date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="form-input tabular-nums"
            />
          </div>

          <button
            onClick={() => runReport(startDate, endDate)}
            disabled={loading}
            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 disabled:opacity-50 text-white font-medium text-xs rounded-lg transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{loading ? 'Running…' : 'Run report'}</span>
          </button>

          <button
            onClick={handleDownloadCsv}
            disabled={downloading}
            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium text-xs rounded-lg transition-colors duration-150 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            {downloading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>{downloading ? 'Preparing…' : 'Download CSV'}</span>
          </button>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="app-card !p-4 sm:!p-5 flex flex-col gap-2">
          <span className="text-xs font-medium text-content-muted dark:text-slate-400">Total period expense</span>
          <h4 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight tabular-nums">
            {settings.currency}{fmt(totalExpense)}
          </h4>
          <span className="text-xs text-content-muted dark:text-slate-500 tabular-nums">
            {txnCount} {txnCount === 1 ? 'transaction' : 'transactions'}
          </span>
        </div>

        <div className="app-card !p-4 sm:!p-5 flex flex-col gap-2">
          <span className="text-xs font-medium text-content-muted dark:text-slate-400">Average transaction</span>
          <h4 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight tabular-nums">
            {settings.currency}{fmt(avgPerTxn)}
          </h4>
          <span className="text-xs text-content-muted dark:text-slate-500 tabular-nums">
            {dailyAvg > 0 ? `${settings.currency}${fmt(dailyAvg)} daily avg` : '—'}
          </span>
        </div>

        <div className="app-card !p-4 sm:!p-5 flex flex-col gap-2">
          <span className="text-xs font-medium text-content-muted dark:text-slate-400">Highest category</span>
          <h4 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight truncate">
            {highestCat}
          </h4>
          <span className="text-xs text-content-muted dark:text-slate-500 tabular-nums">
            {settings.currency}{fmt(highestAmount)}
          </span>
        </div>

        <div className="app-card !p-4 sm:!p-5 flex flex-col gap-2">
          <span className="text-xs font-medium text-content-muted dark:text-slate-400">Lowest category</span>
          <h4 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight truncate">
            {lowestCat}
          </h4>
          <span className="text-xs text-content-muted dark:text-slate-500 tabular-nums">
            {settings.currency}{fmt(lowestAmount)}
          </span>
        </div>
      </div>

      {/* Expenses Log Table */}
      <section className="app-card">
        <header className="pb-4 mb-4 border-b border-border-subtle dark:border-night-line flex items-center justify-between gap-3">
          <div>
            <h3 className="section-title">
              <FileText className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              <span>Expenses log</span>
              <span className="text-xs font-medium text-content-muted dark:text-slate-500 tabular-nums">
                ({reportExpenses.length} {reportExpenses.length === 1 ? 'entry' : 'entries'})
              </span>
            </h3>
          </div>
          <span className="text-xs text-content-muted dark:text-slate-500 font-mono tabular-nums">
            {startDate} → {endDate}
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="text-content-muted dark:text-slate-500 font-medium border-b border-border-subtle dark:border-night-line">
                <th className="pb-2.5 font-medium">Date</th>
                <th className="pb-2.5 font-medium">Title</th>
                <th className="pb-2.5 font-medium">Category</th>
                <th className="pb-2.5 font-medium">Payment</th>
                <th className="pb-2.5 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle dark:divide-night-line">
              {reportExpenses.length > 0 ? (
                reportExpenses.map(e => (
                  <tr key={e.id || e._id} className="hover:bg-slate-50 dark:hover:bg-night-control/40 transition-colors duration-150">
                    <td className="py-2.5 text-content-muted dark:text-slate-400 tabular-nums">{e.date}</td>
                    <td className="py-2.5 font-medium text-slate-900 dark:text-white">{e.title}</td>
                    <td className="py-2.5 text-content-muted dark:text-slate-400">{e.category}</td>
                    <td className="py-2.5 text-content-muted dark:text-slate-400">{e.payment_method || 'Cash'}</td>
                    <td className="py-2.5 text-right font-medium text-slate-900 dark:text-white tabular-nums">
                      {settings.currency}{(e.amount || 0).toLocaleString()}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-content-muted dark:text-slate-500">
                    No expense records found for this date range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
