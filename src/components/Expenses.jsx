import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import CategoryIcon from './CategoryIcon';
import AnimatedAmount from './AnimatedAmount';
import { API_BASE, fetchWithAuth } from '../api';
import {
  Search,
  Filter,
  Plus,
  Edit3,
  Trash2,
  X,
  ScanLine,
  Download,
  Calendar,
  DollarSign
} from 'lucide-react';

export default function Expenses({ onOpenExpenseModal, isModalOpen, setIsModalOpen }) {
  const {
    expenses,
    setExpenses,
    categories,
    paymentMethods,
    settings,
    showConfirm
  } = useApp();

  const availablePaymentMethods = (paymentMethods && paymentMethods.length > 0)
    ? paymentMethods
    : ['Cash', 'UPI', 'Credit Card', 'Debit Card', 'Bank Transfer', 'Wallet'];

  // Filter state
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('');
  const [selectedPay, setSelectedPay] = useState('');
  const [sortBy, setSortBy] = useState('latest');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Modal Form state matching Screenshot
  const [editingId, setEditingId] = useState(null);
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Food');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [date, setDate] = useState('2026-10-07');
  const [time, setTime] = useState('09:00 AM');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  const clearFilters = () => {
    setSearch('');
    setSelectedCat('');
    setSelectedPay('');
    setSortBy('latest');
    setStartDate('');
    setEndDate('');
    setMinAmount('');
    setMaxAmount('');
  };

  const openNewExpenseModal = () => {
    if (onOpenExpenseModal) {
      onOpenExpenseModal(null);
    } else {
      setEditingId(null);
      setAmount('');
      setTitle('');
      setCategory(categories[0]?.name || 'Food');
      setPaymentMethod(paymentMethods[0] || 'Cash');
      setDate(new Date().toISOString().split('T')[0]);
      setTime('09:00 AM');
      setLocation('');
      setNotes('');
      if (setIsModalOpen) setIsModalOpen(true);
    }
  };

  const openEditExpenseModal = (item) => {
    if (onOpenExpenseModal) {
      onOpenExpenseModal(item);
    } else {
      setEditingId(item.id || item._id);
      setAmount(item.amount);
      setTitle(item.title);
      setCategory(item.category || 'Food');
      setPaymentMethod(item.payment_method || 'Cash');
      setDate(item.date || '2026-10-07');
      setTime(item.time || '09:00 AM');
      setLocation(item.location || '');
      setNotes(item.description || item.notes || '');
      if (setIsModalOpen) setIsModalOpen(true);
    }
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (!title || !amount) return;

    try {
      const payload = {
        title,
        amount: parseFloat(amount),
        category,
        payment_method: paymentMethod,
        date,
        time,
        location,
        description: notes
      };

      const url = editingId ? `${API_BASE}/expenses/${editingId}` : `${API_BASE}/expenses`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setIsModalOpen(false);
        const expRes = await fetchWithAuth(`${API_BASE}/expenses`);
        if (expRes.ok) setExpenses(await expRes.json());
      }
    } catch (err) {
      console.error('Error saving expense:', err);
    }
  };

  const handleDeleteExpense = async (id) => {
    const confirmed = await showConfirm(
      'Are you sure you want to delete this expense?',
      'Delete Expense',
      'Delete',
      true
    );
    if (!confirmed) return;

    try {
      const res = await fetchWithAuth(`${API_BASE}/expenses/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setExpenses(prev => prev.filter(e => (e.id || e._id) !== id));
      }
    } catch (err) {
      console.error('Error deleting expense:', err);
    }
  };

  const filteredExpenses = expenses.filter((e) => {
    const mSearch = !search || e.title.toLowerCase().includes(search.toLowerCase());
    const mCat = !selectedCat || e.category === selectedCat;
    const mPay = !selectedPay || e.payment_method === selectedPay;
    const mStart = !startDate || e.date >= startDate;
    const mEnd = !endDate || e.date <= endDate;
    const mMin = !minAmount || e.amount >= parseFloat(minAmount);
    const mMax = !maxAmount || e.amount <= parseFloat(maxAmount);
    return mSearch && mCat && mPay && mStart && mEnd && mMin && mMax;
  }).sort((a, b) => {
    if (sortBy === 'amount-high') return (b.amount || 0) - (a.amount || 0);
    const byDate = (a.date || '').localeCompare(b.date || '');
    return sortBy === 'oldest' ? byDate : -byDate;
  });

  // Phone list: grouped by day, or one flat list when sorted by amount
  const dayLabel = (dateStr) => {
    const day = (offset) => {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      return d.toLocaleDateString('en-CA');
    };
    if (!dateStr) return 'No date';
    if (dateStr === day(0)) return 'Today';
    if (dateStr === day(1)) return 'Yesterday';
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };
  const expenseGroups = [];
  filteredExpenses.forEach((e) => {
    const label = sortBy === 'amount-high' ? 'Highest first' : dayLabel(e.date);
    const last = expenseGroups[expenseGroups.length - 1];
    if (last?.label === label) {
      last.items.push(e);
      last.total += e.amount || 0;
    } else {
      expenseGroups.push({ label, items: [e], total: e.amount || 0 });
    }
  });

  const totalFilteredSum = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

  const handleExportCsv = () => {
    if (!filteredExpenses || filteredExpenses.length === 0) {
      alert('No expenses found matching the current filters to export.');
      return;
    }

    const headers = ['Date', 'Time', 'Title', 'Category', 'Payment Method', 'Amount', 'Location', 'Notes/Description'];
    const rows = filteredExpenses.map(e => [
      `"${(e.date || '').replace(/"/g, '""')}"`,
      `"${(e.time || '').replace(/"/g, '""')}"`,
      `"${(e.title || '').replace(/"/g, '""')}"`,
      `"${(e.category || '').replace(/"/g, '""')}"`,
      `"${(e.payment_method || 'Cash').replace(/"/g, '""')}"`,
      Number(e.amount || 0).toFixed(2),
      `"${(e.location || '').replace(/"/g, '""')}"`,
      `"${(e.description || e.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date().toISOString().split('T')[0];
    link.href = url;
    link.setAttribute('download', `mymoney_expenses_${today}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Search & Filters Collapsible Panel */}
      <div className="app-card space-y-4">
        <div className="flex items-center justify-between cursor-pointer" onClick={() => setIsFilterOpen(!isFilterOpen)}>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-emerald-500" />
            <h3 className="section-title">
              Search and filters
            </h3>
          </div>
          <button onClick={clearFilters} className="text-xs text-slate-400 hover:text-slate-600 font-semibold">
            Clear Filters
          </button>
        </div>

        {isFilterOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div>
              <label className="form-label">Search keywords</label>
              <input
                type="text"
                placeholder="Title, Notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="form-input"
              />
            </div>

            <div>
              <label className="form-label">Category</label>
              <select
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                className="form-input"
              >
                <option value="">All Categories</option>
                {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>

            <div>
              <label className="form-label">Payment method</label>
              <select
                value={selectedPay}
                onChange={(e) => setSelectedPay(e.target.value)}
                className="form-input"
              >
                <option value="">All Payments</option>
                {availablePaymentMethods.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>

            <div>
              <label className="form-label">Sort by</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="form-input"
              >
                <option value="latest">Latest first</option>
                <option value="oldest">Oldest first</option>
                <option value="amount-high">Amount high to low</option>
              </select>
            </div>

            <div>
              <label className="form-label">Start date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="form-input"
              />
            </div>

            <div>
              <label className="form-label">End date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="form-input"
              />
            </div>

            <div>
              <label className="form-label">Min amount</label>
              <input
                type="number" inputMode="decimal"
                placeholder="Min"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="form-input"
              />
            </div>

            <div>
              <label className="form-label">Max amount</label>
              <input
                type="number" inputMode="decimal"
                placeholder="Max"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                className="form-input"
              />
            </div>
          </div>
        )}
      </div>

      {/* Transactions */}
      <div className="app-card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
              <AnimatedAmount id="filtered" value={totalFilteredSum} prefix={settings.currency} />
            </p>
            <p className="text-xs text-content-muted dark:text-slate-400">
              {filteredExpenses.length} {filteredExpenses.length === 1 ? 'transaction' : 'transactions'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-secondary"
            title="Download filtered expenses as CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No expenses found</p>
            <p className="text-xs text-content-muted dark:text-slate-400 mt-1">
              {expenses.length > 0 ? 'Try clearing or changing the filters.' : 'Add your first expense to see it here.'}
            </p>
          </div>
        ) : (
          <>
            {/* Phone: list rows */}
            <div className="md:hidden space-y-5">
              {expenseGroups.map((group) => (
                <section key={group.label}>
                  <div className="flex items-center justify-between text-xs font-medium text-content-muted dark:text-slate-400 pb-1">
                    <h4>{group.label}</h4>
                    <span className="tabular-nums">{settings.currency}{group.total.toLocaleString()}</span>
                  </div>
                  <ul className="stagger">
                    {group.items.map(item => (
                      <li key={item.id || item._id} className="flex items-center gap-3 py-2">
                        <CategoryIcon name={item.category} />
                        <button type="button" onClick={() => openEditExpenseModal(item)} aria-label={`Edit ${item.title}`} className="min-w-0 flex-1 flex items-center gap-3 text-left rounded-lg active:opacity-60 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40">
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</span>
                            <span className="block text-xs text-content-muted dark:text-slate-400 truncate">
                              {item.category} · {item.payment_method || 'Cash'}{item.time ? ` · ${item.time}` : ''}
                            </span>
                          </span>
                          <span className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                            {settings.currency}{item.amount.toLocaleString()}
                          </span>
                        </button>
                        <button type="button" onClick={() => handleDeleteExpense(item.id || item._id)} aria-label={`Delete ${item.title}`} className="icon-btn icon-btn-danger -mr-3 -ml-2">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            {/* Tablet and desktop: table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-night-line text-content-muted dark:text-slate-400">
                    <th className="pb-3 font-medium">Title</th>
                    <th className="pb-3 font-medium">Category</th>
                    <th className="pb-3 font-medium">Payment</th>
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium text-right">Amount</th>
                    <th className="pb-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-night-line">
                  {filteredExpenses.map(item => (
                    <tr key={item.id || item._id} className="hover:bg-slate-50 dark:hover:bg-night-control/40 transition-colors">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{item.title}</p>
                        {item.description && <p className="text-[11px] text-content-muted dark:text-slate-400">{item.description}</p>}
                        {item.location && <p className="text-[11px] text-content-muted dark:text-slate-400">{item.location}</p>}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="px-2 py-1 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 dark:bg-night-control dark:text-slate-300">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-content-muted dark:text-slate-400">{item.payment_method || 'Cash'}</td>
                      <td className="py-3 pr-3 text-content-muted dark:text-slate-400 tabular-nums">{item.date} {item.time || ''}</td>
                      <td className="py-3 text-right font-semibold text-slate-900 dark:text-white tabular-nums">
                        {settings.currency}{item.amount.toLocaleString()}
                      </td>
                      <td className="py-1 text-right whitespace-nowrap">
                        <button type="button" onClick={() => openEditExpenseModal(item)} aria-label={`Edit ${item.title}`} className="icon-btn">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDeleteExpense(item.id || item._id)} aria-label={`Delete ${item.title}`} className="icon-btn icon-btn-danger">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modify Expense Details Modal (Fallback if not provided globally) */}
      {!onOpenExpenseModal && isModalOpen && (
        <div className="sheet-backdrop">
          <div className="glass-modal sheet sm:max-w-lg">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800 dark:text-white">Modify Expense details</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scan Bill/Receipt Banner */}
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-center space-y-1">
              <ScanLine className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h4 className="text-xs font-bold text-slate-800 dark:text-white">Scan Bill / Receipt</h4>
              <p className="text-[11px] text-slate-500">Upload a photo to auto-fill details (Powered by AI)</p>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Amount</label>
                  <input
                    type="number" inputMode="decimal"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div>
                  <label className="form-label">Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Category</label>
                  <div className="flex gap-1.5">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="form-input flex-1"
                    >
                      {category && !categories.some(c => ((typeof c === 'string' ? c : c.name) || '').toLowerCase() === category.toLowerCase()) && (
                        <option key={category} value={category}>{category}</option>
                      )}
                      {categories.map(c => {
                        const catName = typeof c === 'string' ? c : c.name;
                        return <option key={catName} value={catName}>{catName}</option>;
                      })}
                    </select>
                    <button type="button" className="px-2.5 bg-slate-100 dark:bg-night-control border border-slate-200 dark:border-night-active rounded-xl text-slate-600 font-bold">+</button>
                  </div>
                </div>

                <div>
                  <label className="form-label">Payment method</label>
                  <div className="flex gap-1.5">
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="form-input flex-1"
                    >
                      {paymentMethod && !availablePaymentMethods.some(p => (p || '').toLowerCase() === paymentMethod.toLowerCase()) && (
                        <option key={paymentMethod} value={paymentMethod}>{paymentMethod}</option>
                      )}
                      {availablePaymentMethods.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                    <button type="button" className="px-2.5 bg-slate-100 dark:bg-night-control border border-slate-200 dark:border-night-active rounded-xl text-slate-600 font-bold">+</button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div>
                  <label className="form-label">Time</label>
                  <input
                    type="text"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    placeholder="09:00 AM"
                    className="form-input"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Location (optional)</label>
                <input
                  type="text"
                  placeholder="Store or City"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label">Description / notes</label>
                <input
                  type="text"
                  placeholder="Description details"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label">Receipt image</label>
                <input
                  type="file"
                  className="form-input"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-primary w-full"
                >
                  Confirm Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
