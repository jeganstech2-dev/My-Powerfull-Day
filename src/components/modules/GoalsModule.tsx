import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import { Check, Pencil, Plus, Target, Trash2, X } from 'lucide-react';
import type {
  AccentColor,
  Goal,
  GoalCategory,
  GoalMilestone,
  PriorityLevel,
  ThemeMode,
} from '../../types/dashboard';
import {
  createId,
  formatLongDate,
  formatRelativeDay,
  getDaysRemaining,
} from '../../utils/storage';
import { ChartCanvas } from '../ui/ChartCanvas';
import { ConfirmModal, Modal } from '../ui/ConfirmModal';
import { EmptyState } from '../ui/EmptyState';

interface GoalsModuleProps {
  goals: Goal[];
  themeMode: ThemeMode;
  accent: AccentColor;
  openCreateSignal: number;
  onAddGoal: (g: Goal) => void;
  onUpdateGoal: (g: Goal) => void;
  onDeleteGoal: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const GOAL_CATEGORIES: GoalCategory[] = [
  'Personal',
  'Professional',
  'Academic',
  'Finance',
  'Health',
  'Learning',
];

function isGoalOverdue(goal: Goal): boolean {
  return goal.progress < 100 && Boolean(goal.targetDate) && getDaysRemaining(goal.targetDate) < 0;
}

export function GoalsModule({
  goals,
  themeMode,
  accent,
  openCreateSignal,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onNotify,
}: GoalsModuleProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'overdue' | 'completed'>('all');
  const [typeFilter, setTypeFilter] = useState<'All' | GoalCategory>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [goalType, setGoalType] = useState<GoalCategory>('Personal');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [targetDate, setTargetDate] = useState('');
  const [measurableTarget, setMeasurableTarget] = useState('');
  const [progress, setProgress] = useState(0);
  const [milestones, setMilestones] = useState<GoalMilestone[]>([]);
  const [milestoneDraft, setMilestoneDraft] = useState('');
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
    setGoalType('Personal');
    setPriority('Medium');
    setTargetDate('');
    setMeasurableTarget('');
    setProgress(0);
    setMilestones([]);
    setMilestoneDraft('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (g: Goal) => {
    setEditing(g);
    setTitle(g.title);
    setDescription(g.description);
    setGoalType(g.type);
    setPriority(g.priority);
    setTargetDate(g.targetDate);
    setMeasurableTarget(g.measurableTarget || '');
    setProgress(g.progress);
    setMilestones(g.milestones);
    setMilestoneDraft('');
    setFormError('');
    setModalOpen(true);
  };

  const addDraftMilestone = () => {
    const trimmed = milestoneDraft.trim();
    if (!trimmed) return;
    const next = [...milestones, { id: createId('ms'), text: trimmed, completed: false }];
    setMilestones(next);
    setMilestoneDraft('');
    if (next.length > 0) {
      const done = next.filter((m) => m.completed).length;
      setProgress(Math.round((done / next.length) * 100));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a goal title.');
      return;
    }
    const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));
    const payload: Goal = {
      id: editing ? editing.id : createId('goal'),
      title: title.trim(),
      description: description.trim(),
      type: goalType,
      priority,
      targetDate,
      measurableTarget: measurableTarget.trim(),
      progress: clampedProgress,
      milestones,
      createdAt: editing ? editing.createdAt : new Date().toISOString(),
    };
    if (editing) {
      onUpdateGoal(payload);
      onNotify('success', 'Goal updated.');
    } else {
      onAddGoal(payload);
      onNotify('success', 'Goal created.');
    }
    setModalOpen(false);
  };

  const toggleMilestone = (goal: Goal, milestoneId: string) => {
    const updatedMs = goal.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    const done = updatedMs.filter((m) => m.completed).length;
    const nextProgress =
      updatedMs.length > 0 ? Math.round((done / updatedMs.length) * 100) : goal.progress;
    onUpdateGoal({ ...goal, milestones: updatedMs, progress: nextProgress });
  };

  const adjustProgress = (goal: Goal, nextVal: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextVal)));
    onUpdateGoal({ ...goal, progress: clamped });
    if (clamped === 100 && goal.progress < 100) {
      onNotify('success', `Goal completed: "${goal.title}"`);
    }
  };

  const activeCount = goals.filter((g) => g.progress < 100).length;
  const overdueCount = goals.filter(isGoalOverdue).length;
  const completedCount = goals.filter((g) => g.progress >= 100).length;
  const overallAvg =
    goals.length > 0
      ? Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length)
      : 0;

  const filteredGoals = useMemo(() => {
    return goals
      .filter((g) => {
        if (statusFilter === 'active') return g.progress < 100;
        if (statusFilter === 'overdue') return isGoalOverdue(g);
        if (statusFilter === 'completed') return g.progress >= 100;
        return true;
      })
      .filter((g) => (typeFilter === 'All' ? true : g.type === typeFilter))
      .sort((a, b) => {
        const aDone = a.progress >= 100;
        const bDone = b.progress >= 100;
        if (aDone !== bDone) return aDone ? 1 : -1;
        return (a.targetDate || '9999').localeCompare(b.targetDate || '9999');
      });
  }, [goals, statusFilter, typeFilter]);

  const isLight = themeMode === 'light';
  const accentHex =
    accent === 'indigo'
      ? '#6366F1'
      : accent === 'emerald'
        ? '#10B981'
        : accent === 'rose'
          ? '#EC4899'
          : '#A855F7';

  const chartConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const tickColor = isLight ? '#4E4761' : '#9B94B0';
    const gridColor = isLight ? 'rgba(20, 17, 29, 0.08)' : 'rgba(196, 181, 253, 0.09)';
    return {
      type: 'bar',
      data: {
        labels: goals.map((g) =>
          g.title.length > 22 ? `${g.title.slice(0, 22)}…` : g.title
        ),
        datasets: [
          {
            label: 'Progress (%)',
            data: goals.map((g) => g.progress),
            backgroundColor: goals.map((g) =>
              g.progress >= 100 ? '#10B981' : isGoalOverdue(g) ? '#F43F5E' : accentHex
            ),
            borderRadius: 6,
            maxBarThickness: 26,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.parsed.x ?? 0}% complete`,
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            max: 100,
            grid: { color: gridColor },
            ticks: {
              color: tickColor,
              callback: (v) => `${v}%`,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
          y: {
            grid: { display: false },
            ticks: { color: tickColor, font: { family: 'DM Sans, sans-serif', size: 12 } },
          },
        },
      },
    };
  }, [goals, isLight, accentHex]);

  return (
    <div className="space-y-6 animate-view-in">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Overall Completion</div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--accent-secondary)]">
            {overallAvg}%
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-input)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${overallAvg}%`, backgroundColor: accentHex }}
            />
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Active Goals</div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
            {activeCount}
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">Currently in progress</p>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Overdue Goals</div>
          <div
            className={`mt-2 font-mono-num text-2xl font-semibold ${
              overdueCount > 0 ? 'text-rose-400' : 'text-[var(--text-primary)]'
            }`}
          >
            {overdueCount}
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">Past target date</p>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Completed Goals</div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-emerald-400">
            {completedCount}
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Out of {goals.length} total goals
          </p>
        </div>
      </section>

      {goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals created yet"
          description="Set your own personal, academic, financial, or career goals with measurable targets and deadlines."
          actionLabel="Add Goal"
          onAction={openNewModal}
        />
      ) : (
        <>
          {/* Filter Bar */}
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                {(
                  [
                    { id: 'all', label: `All (${goals.length})` },
                    { id: 'active', label: `Active (${activeCount})` },
                    { id: 'overdue', label: `Overdue (${overdueCount})` },
                    { id: 'completed', label: `Completed (${completedCount})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStatusFilter(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === item.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'All' | GoalCategory)}
                aria-label="Filter goals by category"
                className="field-input w-auto py-1.5 text-xs"
              >
                <option value="All">All categories</option>
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={openNewModal}
              className="btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Goal
            </button>
          </section>

          {/* Goals Grid */}
          {filteredGoals.length === 0 ? (
            <div className="surface-card p-10 text-center text-sm text-[var(--text-muted)]">
              No goals match this filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredGoals.map((goal) => {
                const isDone = goal.progress >= 100;
                const overdue = isGoalOverdue(goal);
                return (
                  <article key={goal.id} className="surface-card p-5 flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-[var(--text-muted)]">
                          {goal.type} · {goal.priority} priority ·{' '}
                          <span
                            className={`font-mono-num ${
                              overdue ? 'text-rose-400' : ''
                            }`}
                          >
                            {goal.targetDate
                              ? isDone
                                ? `Target ${formatLongDate(goal.targetDate)}`
                                : formatRelativeDay(goal.targetDate)
                              : 'No target date'}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-[var(--text-primary)] mt-1">
                          {goal.title}
                        </h3>
                        {goal.measurableTarget && (
                          <div className="text-xs text-[var(--accent-secondary)] mt-1">
                            Target: {goal.measurableTarget}
                          </div>
                        )}
                        {goal.description && (
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            {goal.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(goal)}
                          aria-label={`Edit ${goal.title}`}
                          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(goal)}
                          aria-label={`Delete ${goal.title}`}
                          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-rose-400 hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Manual progress slider & numeric readout */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span
                          className={
                            isDone
                              ? 'text-emerald-400 font-medium'
                              : overdue
                                ? 'text-rose-400 font-medium'
                                : 'text-[var(--text-secondary)]'
                          }
                        >
                          {isDone ? 'Completed' : overdue ? 'Overdue' : 'Progress'}
                        </span>
                        <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                          {goal.progress}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={goal.progress}
                        onChange={(e) => adjustProgress(goal, Number(e.target.value))}
                        aria-label={`Update progress for ${goal.title}`}
                        className="w-full accent-[var(--accent)] cursor-pointer"
                      />
                    </div>

                    {/* Milestones */}
                    {goal.milestones.length > 0 && (
                      <ul className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                        {goal.milestones.map((ms) => (
                          <li key={ms.id}>
                            <button
                              type="button"
                              onClick={() => toggleMilestone(goal, ms.id)}
                              className="w-full flex items-center gap-2.5 text-left text-xs py-1 group"
                            >
                              <span
                                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                  ms.completed
                                    ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                    : 'border-[var(--border-strong)] group-hover:border-[var(--accent)]'
                                }`}
                              >
                                {ms.completed && <Check className="w-3 h-3" />}
                              </span>
                              <span
                                className={
                                  ms.completed
                                    ? 'line-through text-[var(--text-muted)]'
                                    : 'text-[var(--text-secondary)]'
                                }
                              >
                                {ms.text}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Quick actions */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      {!isDone ? (
                        <>
                          <button
                            type="button"
                            onClick={() => adjustProgress(goal, goal.progress + 10)}
                            className="btn-ghost px-3 py-1.5 text-xs font-medium rounded-md"
                          >
                            +10% Progress
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustProgress(goal, 100)}
                            className="text-xs font-medium text-[var(--accent-secondary)] hover:underline"
                          >
                            Mark completed
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-emerald-400">Goal achieved</span>
                          <button
                            type="button"
                            onClick={() => adjustProgress(goal, 50)}
                            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            Reopen
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Progress Comparison Chart */}
          <section className="surface-card p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Goal Progress Overview
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 mb-4">
              Green indicates completed goals · Red indicates overdue goals
            </p>
            <ChartCanvas
              config={chartConfig}
              className="h-64 w-full"
              ariaLabel="Horizontal bar chart comparing goal completion percentages"
            />
          </section>
        </>
      )}

      {/* Goal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Goal' : 'Add Goal'}
        subtitle="Define your goal, measurable target, deadline, and milestones."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Goal Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter goal title"
              className="field-input"
              maxLength={100}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Measurable Target (optional)
            </label>
            <input
              type="text"
              value={measurableTarget}
              onChange={(e) => setMeasurableTarget(e.target.value)}
              placeholder="e.g., Save ₹20,000 or Finish 10 chapters"
              className="field-input"
              maxLength={80}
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
              placeholder="Describe how you plan to achieve this goal"
              className="field-input resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Category
              </label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as GoalCategory)}
                className="field-input"
              >
                {GOAL_CATEGORIES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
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
                Target Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="field-input font-mono-num"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label className="font-medium text-[var(--text-secondary)]">Progress (%)</label>
              <span className="font-mono-num text-[var(--text-primary)]">{progress}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Milestones (optional)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={milestoneDraft}
                onChange={(e) => setMilestoneDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDraftMilestone();
                  }
                }}
                placeholder="Add a milestone step..."
                className="field-input flex-1"
              />
              <button
                type="button"
                onClick={addDraftMilestone}
                className="btn-ghost px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
              >
                Add
              </button>
            </div>
            {milestones.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {milestones.map((ms) => (
                  <li
                    key={ms.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md bg-[var(--bg-input)] text-xs"
                  >
                    <span className="truncate text-[var(--text-secondary)]">{ms.text}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setMilestones((prev) => prev.filter((item) => item.id !== ms.id))
                      }
                      aria-label={`Remove milestone ${ms.text}`}
                      className="text-[var(--text-muted)] hover:text-rose-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
              {editing ? 'Save Changes' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteGoal(deleteTarget.id);
            onNotify('info', `Deleted goal "${deleteTarget.title}".`);
          }
        }}
        title="Delete goal?"
        description={`Remove "${deleteTarget?.title ?? ''}" and all its milestones permanently?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
