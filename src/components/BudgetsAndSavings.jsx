import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import Budgets from './Budgets';
import { API_BASE, fetchWithAuth } from '../api';
import { Plus, PiggyBank, X, Trash2, ArrowUpRight, CheckCircle2 } from 'lucide-react';

export default function BudgetsAndSavings() {
  const { savingsGoals, setSavingsGoals, settings, showConfirm } = useApp();
  
  // Savings Modal State
  const [isSavingsModalOpen, setIsSavingsModalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [initialSaved, setInitialSaved] = useState('0');

  // Add Contribution Modal State
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [contributeAmount, setContributeAmount] = useState('');

  // Savings Handlers
  const handleSaveGoal = async (e) => {
    e.preventDefault();
    if (!goalTitle || !targetAmount) return;

    try {
      const res = await fetchWithAuth(`${API_BASE}/savings`, {
        method: 'POST',
        body: JSON.stringify({
          title: goalTitle,
          target_amount: parseFloat(targetAmount),
          saved_amount: parseFloat(initialSaved || 0)
        })
      });

      if (res.ok) {
        setIsSavingsModalOpen(false);
        setGoalTitle('');
        setTargetAmount('');
        setInitialSaved('0');
        const sRes = await fetchWithAuth(`${API_BASE}/savings`);
        if (sRes.ok) setSavingsGoals(await sRes.json());
      }
    } catch (err) {
      console.error('Error saving goal:', err);
    }
  };

  const handleAddContribution = async (e) => {
    e.preventDefault();
    if (!selectedGoal || !contributeAmount || isNaN(parseFloat(contributeAmount))) return;

    const newSaved = (selectedGoal.saved_amount || 0) + parseFloat(contributeAmount);
    const goalId = selectedGoal.id || selectedGoal._id;

    try {
      const res = await fetchWithAuth(`${API_BASE}/savings/${goalId}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: selectedGoal.title,
          target_amount: selectedGoal.target_amount,
          saved_amount: newSaved
        })
      });

      if (res.ok) {
        setIsContributeModalOpen(false);
        setSelectedGoal(null);
        setContributeAmount('');
        const sRes = await fetchWithAuth(`${API_BASE}/savings`);
        if (sRes.ok) setSavingsGoals(await sRes.json());
      }
    } catch (err) {
      console.error('Error contributing to goal:', err);
    }
  };

  const handleDeleteGoal = async (g) => {
    const confirmed = await showConfirm(
      `Are you sure you want to delete the "${g.title}" savings goal?`,
      'Delete Savings Goal',
      'Delete',
      true
    );
    if (!confirmed) return;

    try {
      const id = g.id || g._id;
      const res = await fetchWithAuth(`${API_BASE}/savings/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setSavingsGoals(prev => prev.filter(item => (item.id || item._id) !== id));
      }
    } catch (err) {
      console.error('Error deleting goal:', err);
    }
  };

  return (
    <div className="space-y-8">
      <Budgets />

      {/* Savings Goals */}
      <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-night-line">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <PiggyBank className="w-5 h-5 text-emerald-500" />
              <h3 className="section-title">
                Savings goals
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Create target milestones and track progress over time
            </p>
          </div>

          <button
            onClick={() => setIsSavingsModalOpen(true)}
            className="btn-primary shrink-0"
          >
            <Plus className="w-4 h-4" /> Create Savings Goal
          </button>
        </div>

        {savingsGoals && savingsGoals.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {savingsGoals.map((g) => {
              const saved = g.saved_amount || 0;
              const target = g.target_amount || 1;
              const pct = Math.min(100, Math.round((saved / target) * 100));
              const isCompleted = saved >= target;

              return (
                <div key={g.id || g._id} className="app-card space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                        {g.title}
                        {isCompleted && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                      </h4>
                      <span className="text-[11px] text-slate-400 font-semibold uppercase">TARGET MILESTONE</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setSelectedGoal(g);
                          setContributeAmount('');
                          setIsContributeModalOpen(true);
                        }}
                        aria-label="Add funds" className="icon-btn"
                        title="Add Contribution"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteGoal(g)}
                        aria-label="Delete goal" className="icon-btn icon-btn-danger"
                        title="Delete Goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-slate-800 dark:text-white">
                      {settings.currency}{saved.toLocaleString()}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      Goal: {settings.currency}{target.toLocaleString()}
                    </span>
                  </div>

                  <div className="w-full bg-slate-100 dark:bg-night-control rounded-full h-2 overflow-hidden">
                    <div
                      className={`bar-right h-full rounded-full transition-all duration-500 ${
                        isCompleted ? 'bg-emerald-500' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-500">{pct}% Achieved</span>
                    <button
                      onClick={() => {
                        setSelectedGoal(g);
                        setContributeAmount('');
                        setIsContributeModalOpen(true);
                      }}
                      className="text-emerald-600 hover:underline"
                    >
                      + Add Funds
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="app-card min-h-[140px] flex flex-col items-center justify-center text-center space-y-2">
            <PiggyBank className="w-8 h-8 text-slate-300 dark:text-slate-600" />
            <p className="text-xs text-slate-400 italic">No savings goals created yet</p>
            <button
              onClick={() => setIsSavingsModalOpen(true)}
              className="text-xs text-emerald-600 font-bold hover:underline"
            >
              + Create First Savings Goal
            </button>
          </div>
        )}
      </div>

      {/* Create Savings Goal Modal */}
      {isSavingsModalOpen && (
        <div className="sheet-backdrop">
          <div className="glass-modal sheet sm:max-w-md">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800 dark:text-white">New Savings Goal</h3>
              <button onClick={() => setIsSavingsModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveGoal} className="space-y-4">
              <div>
                <label className="form-label">Goal Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vacation Trip, Emergency Fund"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  className="form-input"
                />
              </div>
              <div>
                <label className="form-label">Target Amount ({settings.currency})</label>
                <input
                  type="number" inputMode="decimal"
                  step="any"
                  required
                  placeholder="e.g. 50000"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  className="form-input"
                />
              </div>
              <div>
                <label className="form-label">Initial Saved Amount ({settings.currency})</label>
                <input
                  type="number" inputMode="decimal"
                  step="any"
                  placeholder="0"
                  value={initialSaved}
                  onChange={(e) => setInitialSaved(e.target.value)}
                  className="form-input"
                />
              </div>
              <button type="submit" className="btn-primary w-full">
                Create Savings Goal
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Contribution Modal */}
      {isContributeModalOpen && selectedGoal && (
        <div className="sheet-backdrop">
          <div className="glass-modal sheet sm:max-w-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800 dark:text-white">Add Contribution</h3>
              <button onClick={() => setIsContributeModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Contribute to <span className="font-bold text-slate-700 dark:text-slate-300">{selectedGoal.title}</span> (Target: {settings.currency}{selectedGoal.target_amount.toLocaleString()})
            </p>
            <form onSubmit={handleAddContribution} className="space-y-4">
              <div>
                <label className="form-label">Contribution Amount ({settings.currency})</label>
                <input
                  type="number" inputMode="decimal"
                  step="any"
                  required
                  placeholder="e.g. 1000"
                  value={contributeAmount}
                  onChange={(e) => setContributeAmount(e.target.value)}
                  className="form-input"
                />
              </div>
              <button type="submit" className="btn-primary w-full">
                Save Contribution
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
