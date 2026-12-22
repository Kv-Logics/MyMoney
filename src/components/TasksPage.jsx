import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { API_BASE, fetchWithAuth } from '../api';
import { CheckSquare, Plus, Folder, Calendar, Trash2, X } from 'lucide-react';

export default function TasksPage() {
  const { tasks, setTasks, showConfirm } = useApp();
  const [selectedCat, setSelectedCat] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Work');
  const [priority, setPriority] = useState('MEDIUM');
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [newItemText, setNewItemText] = useState('');
  const [newItemDate, setNewItemDate] = useState('');
  const [draftChecklist, setDraftChecklist] = useState([]);

  const handleDeleteTask = async (id) => {
    const confirmed = await showConfirm(
      'Are you sure you want to delete this task?',
      'Delete Task',
      'Delete',
      true
    );
    if (!confirmed) return;

    try {
      if (id && !String(id).startsWith('local_')) {
        await fetchWithAuth(`${API_BASE}/tasks/${id}`, {
          method: 'DELETE'
        });
      }
    } catch (err) {
      console.error('Error deleting task on backend:', err);
    }

    setTasks(prev => prev.filter(t => (t.id || t._id) !== id));
  };

  const handleToggleCheck = (taskId, itemIdx) => {
    setTasks(prev => prev.map(t => {
      if ((t.id || t._id) === taskId && t.items) {
        const newItems = [...t.items];
        newItems[itemIdx].done = !newItems[itemIdx].done;
        const doneCount = newItems.filter(i => i.done).length;
        const newPct = Math.round((doneCount / newItems.length) * 100);
        return { ...t, items: newItems, progress: newPct };
      }
      return t;
    }));
  };

  const today = new Date().toLocaleDateString('en-CA');
  const isOverdue = (t) => Boolean(t.due_date) && t.due_date < today && (t.progress || 0) < 100;
  const visibleTasks = tasks.filter(t =>
    (!selectedCat || (t.category || 'Work') === selectedCat) &&
    (!selectedPriority || t.priority === selectedPriority) &&
    (!selectedStatus || isOverdue(t))
  );

  return (
    <div className="space-y-6">
      {/* Header & Filter Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="page-title">Tasks</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Organize and track tasks, checklists, and daily activities alongside expenses
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3">
          <select value={selectedCat} onChange={(e) => setSelectedCat(e.target.value)} className="form-input">
            <option value="">All Categories</option>
            <option value="Work">Work</option>
            <option value="Study">Study</option>
            <option value="Personal">Personal</option>
            <option value="Finance">Finance</option>
          </select>

          <select value={selectedPriority} onChange={(e) => setSelectedPriority(e.target.value)} className="form-input">
            <option value="">All Priorities</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)} className="form-input">
            <option value="">All Statuses</option>
            <option value="Overdue">Overdue</option>
          </select>

          <button
            onClick={() => setIsModalOpen(true)}
            className="btn-primary shrink-0"
          >
            <Plus className="w-4 h-4" /> Add New Task
          </button>
        </div>
      </div>

      {visibleTasks.length === 0 && (
        <div className="app-card py-10 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{tasks.length > 0 ? 'No tasks match these filters' : 'No tasks yet'}</p>
          <p className="text-xs text-content-muted dark:text-slate-400 mt-1">{tasks.length > 0 ? 'Choose different filters to see your tasks.' : 'Add a task to track it alongside your expenses.'}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleTasks.map(t => (
          <div key={t.id || t._id} className="app-card space-y-4">
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                t.priority === 'HIGH' ? 'bg-rose-100 text-rose-600 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/50' : 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50'
              }`}>
                {t.priority}
              </span>

              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                isOverdue(t)
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400'
                  : 'bg-slate-100 text-slate-600 dark:bg-night-control dark:text-slate-300'
              }`}>
                {isOverdue(t) ? 'Overdue' : (t.status || 'Pending')}
              </span>
            </div>

            <div>
              <h4 className="text-base font-bold text-slate-800 dark:text-white">{t.title}</h4>
              <div className="flex items-center justify-between text-xs text-slate-400 mt-2">
                <div className="flex items-center gap-1.5">
                  <Folder className="w-3.5 h-3.5" />
                  <span>{t.category || 'Work'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{t.due_date}</span>
                </div>
              </div>
            </div>

            {/* Progress bar */}
            <div>
              <div className="w-full bg-slate-100 dark:bg-night-control rounded-full h-1.5 overflow-hidden">
                <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${t.progress}%` }}></div>
              </div>
              <span className="text-[11px] text-slate-400 font-bold block text-right mt-1">{Math.round(t.progress)}%</span>
            </div>

            {/* Checklist items */}
            {t.items && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-night-line">
                {t.items.map((item, idx) => (
                  <label key={idx} className="flex items-center gap-3 min-h-[36px] text-sm sm:text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => handleToggleCheck(t.id || t._id, idx)}
                      className="w-4 h-4 rounded border-slate-300 accent-emerald-600"
                    />
                    <span className={item.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}>
                      {item.text}
                    </span>
                  </label>
                ))}
              </div>
            )}

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-100 dark:border-night-line flex items-center justify-end gap-3 text-xs">
              <button onClick={() => handleDeleteTask(t.id || t._id)} className="min-h-[44px] sm:min-h-[32px] px-2 text-rose-600 dark:text-rose-400 hover:text-rose-700 font-semibold flex items-center gap-1">
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    {/* Create Task Modal */}
      {isModalOpen && (
        <div className="sheet-backdrop">
          <div className="glass-modal sheet sm:max-w-md">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800 dark:text-white">Create New Task</h3>
              <button aria-label="Close" onClick={() => setIsModalOpen(false)} className="icon-btn -mr-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={async (e) => {
              e.preventDefault();
              const payload = {
                title,
                category,
                priority,
                due_date: dueDate,
                status: 'Pending',
                progress: 0,
                items: draftChecklist
              };
              try {
                const res = await fetchWithAuth(`${API_BASE}/tasks`, {
                  method: 'POST',
                  body: JSON.stringify(payload)
                });
                if (res.ok) {
                  const saved = await res.json();
                  setTasks(prev => [...prev, saved]);
                } else {
                  setTasks(prev => [...prev, { ...payload, id: `local_${Date.now()}` }]);
                }
              } catch (err) {
                setTasks(prev => [...prev, { ...payload, id: `local_${Date.now()}` }]);
              }
              setIsModalOpen(false);
              setTitle('');
              setCategory('Work');
              setPriority('MEDIUM');
              setDueDate(new Date().toISOString().split('T')[0]);
              setDraftChecklist([]);
            }} className="space-y-4">
              
              <div>
                <label className="form-label">Task Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Pay electricity bill"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="form-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="form-input"
                  >
                    <option value="Work">Work</option>
                    <option value="Study">Study</option>
                    <option value="Personal">Personal</option>
                    <option value="Finance">Finance</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="form-input"
                  >
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label">Due Date</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label">Checklist Items</label>
                <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_9.5rem_auto] items-center gap-2 mb-3">
                  <input
                    type="text"
                    placeholder="Sub-task"
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    className="form-input col-span-2 sm:col-span-1"
                  />
                  <input
                    type="date"
                    value={newItemDate}
                    onChange={(e) => setNewItemDate(e.target.value)}
                    aria-label="Sub-task due date" className="form-input"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newItemText.trim()) {
                        setDraftChecklist(prev => [...prev, { text: newItemText.trim(), due_date: newItemDate, done: false }]);
                        setNewItemText('');
                        setNewItemDate('');
                      }
                    }}
                    aria-label="Add sub-task" className="w-11 h-11 sm:w-9 sm:h-9 flex items-center justify-center bg-slate-200 dark:bg-night-active hover:bg-slate-300 dark:hover:bg-slate-600 rounded-xl transition"
                  >
                    <Plus className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  </button>
                </div>

                {draftChecklist.length > 0 && (
                  <div className="space-y-2 mb-4 max-h-32 overflow-y-auto pr-1">
                    {draftChecklist.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-slate-50 dark:bg-night-raised/50 border border-slate-200 dark:border-night-line rounded-lg p-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-700 dark:text-slate-300">{item.text}</span>
                          {item.due_date && <span className="bg-slate-200 dark:bg-night-control text-slate-500 px-1.5 py-0.5 rounded text-[11px]">{item.due_date}</span>}
                        </div>
                        <button
                          type="button"
                          onClick={() => setDraftChecklist(prev => prev.filter((_, i) => i !== idx))}
                          className="text-rose-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn-primary w-full"
              >
                Save Task
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
