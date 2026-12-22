import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckSquare,
  Clock,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { PriorityLevel, TaskItem } from '../../types/dashboard';
import {
  createId,
  exportToCSV,
  formatRelativeDay,
  getDaysRemaining,
  getTodayISO,
  TASK_CATEGORIES,
} from '../../utils/storage';
import { ConfirmModal, Modal } from '../ui/ConfirmModal';
import { EmptyState } from '../ui/EmptyState';

interface TasksModuleProps {
  tasks: TaskItem[];
  openCreateSignal: number;
  onAddTask: (task: TaskItem) => void;
  onUpdateTask: (task: TaskItem) => void;
  onDeleteTask: (id: string) => void;
  onToggleTask: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

const PRIORITY_COLOR: Record<PriorityLevel, string> = {
  High: 'text-rose-400',
  Medium: 'text-amber-400',
  Low: 'text-emerald-400',
};

export function TasksModule({
  tasks,
  openCreateSignal,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTask,
  onNotify,
}: TasksModuleProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'overdue' | 'completed'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'created'>('dueDate');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick add bar
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<PriorityLevel>('Medium');
  const [quickDueDate, setQuickDueDate] = useState(getTodayISO());

  // Full modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [dueTime, setDueTime] = useState('18:00');
  const [estimatedMinutes, setEstimatedMinutes] = useState('30');
  const [category, setCategory] = useState(TASK_CATEGORIES[0]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (openCreateSignal > 0) {
      openNewModal();
    }
  }, [openCreateSignal]);

  const openNewModal = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setPriority('Medium');
    setDueDate(getTodayISO());
    setDueTime('18:00');
    setEstimatedMinutes('30');
    setCategory(TASK_CATEGORIES[0]);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (t: TaskItem) => {
    setEditing(t);
    setTitle(t.title);
    setDescription(t.description);
    setPriority(t.priority);
    setDueDate(t.dueDate);
    setDueTime(t.dueTime);
    setEstimatedMinutes(String(t.estimatedMinutes));
    setCategory(t.category);
    setFormError('');
    setModalOpen(true);
  };

  const handleQuickAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onAddTask({
      id: createId('task'),
      title: trimmed,
      description: '',
      priority: quickPriority,
      dueDate: quickDueDate,
      dueTime: '',
      estimatedMinutes: 30,
      category: 'General',
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    });
    setQuickTitle('');
    onNotify('success', 'Task added.');
  };

  const handleModalSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    const mins = Number(estimatedMinutes);
    if (!trimmed) {
      setFormError('Please enter a task title.');
      return;
    }
    if (!Number.isFinite(mins) || mins < 0 || mins > 1440) {
      setFormError('Estimated time must be between 0 and 1440 minutes.');
      return;
    }
    if (editing) {
      onUpdateTask({
        ...editing,
        title: trimmed,
        description: description.trim(),
        priority,
        dueDate,
        dueTime,
        estimatedMinutes: Math.round(mins),
        category,
      });
      onNotify('success', 'Task updated.');
    } else {
      onAddTask({
        id: createId('task'),
        title: trimmed,
        description: description.trim(),
        priority,
        dueDate,
        dueTime,
        estimatedMinutes: Math.round(mins),
        category,
        completed: false,
        completedAt: null,
        createdAt: new Date().toISOString(),
      });
      onNotify('success', 'Task created.');
    }
    setModalOpen(false);
  };

  const pendingCount = tasks.filter((t) => !t.completed).length;
  const overdueCount = tasks.filter(
    (t) => !t.completed && Boolean(t.dueDate) && getDaysRemaining(t.dueDate) < 0
  ).length;
  const completedCount = tasks.filter((t) => t.completed).length;
  const pendingMinutes = tasks
    .filter((t) => !t.completed)
    .reduce((sum, t) => sum + (Number(t.estimatedMinutes) || 0), 0);

  const upcomingTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.completed && t.dueDate && getDaysRemaining(t.dueDate) <= 7)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (statusFilter === 'pending') return !t.completed;
        if (statusFilter === 'overdue') {
          return !t.completed && Boolean(t.dueDate) && getDaysRemaining(t.dueDate) < 0;
        }
        if (statusFilter === 'completed') return t.completed;
        return true;
      })
      .filter((t) => (priorityFilter === 'All' ? true : t.priority === priorityFilter))
      .filter((t) =>
        q
          ? t.title.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (sortBy === 'priority') {
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        }
        if (sortBy === 'created') {
          return b.createdAt.localeCompare(a.createdAt);
        }
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      });
  }, [tasks, statusFilter, priorityFilter, sortBy, searchQuery]);

  const handleExportCSV = () => {
    if (tasks.length === 0) {
      onNotify('info', 'No tasks to export.');
      return;
    }
    exportToCSV(
      'tasks-list.csv',
      ['Title', 'Priority', 'Category', 'Due Date', 'Due Time', 'Est. Minutes', 'Status', 'Description'],
      tasks.map((t) => [
        t.title,
        t.priority,
        t.category,
        t.dueDate,
        t.dueTime,
        t.estimatedMinutes,
        t.completed ? 'Completed' : 'Pending',
        t.description,
      ])
    );
    onNotify('success', 'Exported tasks to CSV.');
  };

  return (
    <div className="space-y-6 animate-view-in">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Pending Tasks</div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
            {pendingCount}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] font-mono-num">
            {Math.floor(pendingMinutes / 60)}h {pendingMinutes % 60}m estimated focus
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Completed Tasks</div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-emerald-400">
            {completedCount}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            {tasks.length > 0 ? `${Math.round((completedCount / tasks.length) * 100)}% completion rate` : 'No tasks yet'}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Due Within 7 Days</div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--accent-secondary)]">
            {upcomingTasks.length}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            {tasks.filter((t) => !t.completed && t.priority === 'High').length} high priority open
          </p>
        </div>
      </section>

      {/* Quick Add Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="surface-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Quick add a task..."
          className="field-input flex-1"
          aria-label="Quick add task title"
        />
        <select
          value={quickPriority}
          onChange={(e) => setQuickPriority(e.target.value as PriorityLevel)}
          aria-label="Quick add task priority"
          className="field-input sm:w-28"
        >
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>
        <input
          type="date"
          value={quickDueDate}
          onChange={(e) => setQuickDueDate(e.target.value)}
          aria-label="Quick add due date"
          className="field-input sm:w-40 font-mono-num"
        />
        <button
          type="submit"
          className="btn-accent inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </form>

      {tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Your task list is empty"
          description="Add tasks with priorities and deadlines to stay organized throughout the week."
          actionLabel="Add First Task"
          onAction={openNewModal}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Task List */}
          <div className="surface-card overflow-hidden xl:col-span-8">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)]">
                  {(
                    [
                      { id: 'all', label: `All (${tasks.length})` },
                      { id: 'pending', label: `Pending (${pendingCount})` },
                      { id: 'overdue', label: `Overdue (${overdueCount})` },
                      { id: 'completed', label: `Done (${completedCount})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStatusFilter(item.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        statusFilter === item.id
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as 'All' | PriorityLevel)}
                  aria-label="Filter by priority"
                  className="field-input w-auto py-1.5 text-xs"
                >
                  <option value="All">All priorities</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'dueDate' | 'priority' | 'created')}
                  aria-label="Sort tasks"
                  className="field-input w-auto py-1.5 text-xs"
                >
                  <option value="dueDate">Sort: Due date</option>
                  <option value="priority">Sort: Priority</option>
                  <option value="created">Sort: Newest</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 lg:flex-initial">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search tasks..."
                    className="field-input pl-8 py-1.5 text-xs w-full lg:w-40"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--text-muted)]">
                No tasks match your current filters.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {filteredTasks.map((t) => {
                  const days = getDaysRemaining(t.dueDate);
                  return (
                    <li
                      key={t.id}
                      className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-[var(--bg-surface-hover)]/60 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleTask(t.id)}
                          aria-label={`Mark ${t.title} ${t.completed ? 'pending' : 'completed'}`}
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            t.completed
                              ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                              : 'border-[var(--border-strong)] hover:border-[var(--accent)]'
                          }`}
                        >
                          {t.completed && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium ${
                              t.completed
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {t.title}
                          </div>
                          {t.description && (
                            <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                              {t.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mt-1 text-[var(--text-muted)]">
                            <span className={PRIORITY_COLOR[t.priority]}>
                              {t.priority}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{t.category}</span>
                            {t.estimatedMinutes > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-num">{t.estimatedMinutes}m</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-mono-num whitespace-nowrap ${
                            t.completed
                              ? 'text-[var(--text-muted)]'
                              : days < 0
                                ? 'text-rose-400'
                                : days <= 1
                                  ? 'text-amber-400'
                                  : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {t.completed ? 'Done' : formatRelativeDay(t.dueDate)}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditModal(t)}
                          aria-label={`Edit ${t.title}`}
                          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          aria-label={`Delete ${t.title}`}
                          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-rose-400 hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Upcoming Deadlines Panel */}
          <aside className="surface-card p-5 xl:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Upcoming Deadlines
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Overdue &amp; next 7 days
                </p>
              </div>
              <Clock className="w-4 h-4 text-[var(--accent-secondary)]" />
            </div>

            {upcomingTasks.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                No urgent task deadlines in the next 7 days.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {upcomingTasks.map((t) => {
                  const days = getDaysRemaining(t.dueDate);
                  return (
                    <li key={t.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm text-[var(--text-primary)] truncate">
                          {t.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] mt-0.5">
                          <span className={PRIORITY_COLOR[t.priority]}>{t.priority}</span> ·{' '}
                          <span className="font-mono-num">
                            {t.dueTime ? `${t.dueTime} · ` : ''}
                            {t.estimatedMinutes}m
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono-num whitespace-nowrap shrink-0 ${
                          days < 0 ? 'text-rose-400' : days === 0 ? 'text-amber-400' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {formatRelativeDay(t.dueDate)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              onClick={openNewModal}
              className="btn-ghost w-full py-2 text-xs font-medium rounded-lg"
            >
              Add Detailed Task
            </button>
          </aside>
        </div>
      )}

      {/* Detailed Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : 'New Task'}
      >
        <form onSubmit={handleModalSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Task Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Prepare presentation slides"
              className="field-input"
              maxLength={100}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Description (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add helpful context or checklist notes"
              className="field-input resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="field-input"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="field-input"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="field-input font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Due Time
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="field-input font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Est. Minutes
              </label>
              <input
                type="number"
                min={0}
                max={1440}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="field-input font-mono-num"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-ghost px-4 py-2 text-sm font-medium rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="btn-accent px-4 py-2 text-sm font-medium rounded-lg">
              {editing ? 'Save Changes' : 'Add Task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteTask(deleteTarget.id);
            onNotify('info', `Deleted "${deleteTarget.title}".`);
          }
        }}
        title="Delete task?"
        description={`Permanently remove "${deleteTarget?.title ?? ''}" from your task manager?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
