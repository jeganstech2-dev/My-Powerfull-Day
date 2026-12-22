import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import {
  Activity,
  Check,
  Download,
  Flame,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  ActivityLogMap,
  ActivityType,
  DailyActivity,
  ThemeMode,
  AccentColor,
} from '../../types/dashboard';
import {
  computeStreak,
  createId,
  exportToCSV,
  formatShortDate,
  getLastNDatesISO,
  getTodayISO,
} from '../../utils/storage';
import { ChartCanvas } from '../ui/ChartCanvas';
import { ConfirmModal, Modal } from '../ui/ConfirmModal';
import { EmptyState } from '../ui/EmptyState';

interface DailyLifeModuleProps {
  activities: DailyActivity[];
  activityLogs: ActivityLogMap;
  themeMode: ThemeMode;
  accent: AccentColor;
  openCreateSignal: number;
  onAddActivity: (activity: DailyActivity) => void;
  onUpdateActivity: (activity: DailyActivity) => void;
  onDeleteActivity: (id: string) => void;
  onToggleCompletion: (activityId: string, dateISO: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const ACTIVITY_TYPES: ActivityType[] = ['Routine', 'Habit', 'Activity'];
const ACTIVITY_CATEGORIES = ['Health', 'Study', 'Skill', 'Productivity', 'Personal', 'Mindfulness'];

export function DailyLifeModule({
  activities,
  activityLogs,
  themeMode,
  accent,
  openCreateSignal,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity,
  onToggleCompletion,
  onNotify,
}: DailyLifeModuleProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [typeFilter, setTypeFilter] = useState<'All' | ActivityType>('All');
  const [activeTab, setActiveTab] = useState<'checklist' | 'history'>('checklist');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyActivity | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DailyActivity | null>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<ActivityType>('Habit');
  const [category, setCategory] = useState('Health');
  const [timeSlot, setTimeSlot] = useState('08:00');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (openCreateSignal > 0) {
      openNewModal();
    }
  }, [openCreateSignal]);

  const openNewModal = () => {
    setEditing(null);
    setTitle('');
    setType('Habit');
    setCategory('Health');
    setTimeSlot('08:00');
    setDurationMinutes('30');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (act: DailyActivity) => {
    setEditing(act);
    setTitle(act.title);
    setType(act.type);
    setCategory(act.category);
    setTimeSlot(act.timeSlot);
    setDurationMinutes(String(act.durationMinutes));
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    const mins = Number(durationMinutes);
    if (!trimmed) {
      setFormError('Please enter an activity name.');
      return;
    }
    if (!Number.isFinite(mins) || mins < 1 || mins > 600) {
      setFormError('Duration must be between 1 and 600 minutes.');
      return;
    }
    if (editing) {
      onUpdateActivity({
        ...editing,
        title: trimmed,
        type,
        category,
        timeSlot,
        durationMinutes: Math.round(mins),
      });
      onNotify('success', 'Activity updated.');
    } else {
      onAddActivity({
        id: createId('act'),
        title: trimmed,
        type,
        category,
        timeSlot,
        durationMinutes: Math.round(mins),
        active: true,
        createdAt: new Date().toISOString(),
      });
      onNotify('success', 'Activity added to your daily tracker.');
    }
    setModalOpen(false);
  };

  const last7Dates = useMemo(() => getLastNDatesISO(7), []);
  const activeActivities = useMemo(
    () => activities.filter((a) => a.active),
    [activities]
  );

  const filteredActivities = useMemo(() => {
    return activeActivities
      .filter((a) => (typeFilter === 'All' ? true : a.type === typeFilter))
      .sort((a, b) => (a.timeSlot || '99:99').localeCompare(b.timeSlot || '99:99'));
  }, [activeActivities, typeFilter]);

  const completedOnSelected = activityLogs[selectedDate] ?? [];
  const dailyDoneCount = activeActivities.filter((a) =>
    completedOnSelected.includes(a.id)
  ).length;
  const dailyPercent =
    activeActivities.length > 0
      ? Math.round((dailyDoneCount / activeActivities.length) * 100)
      : 0;

  const weeklyTotals = useMemo(() => {
    const possible = activeActivities.length * 7;
    if (possible === 0) return { done: 0, possible: 0, percent: 0 };
    let done = 0;
    for (const d of last7Dates) {
      const ids = activityLogs[d] ?? [];
      done += activeActivities.filter((a) => ids.includes(a.id)).length;
    }
    return { done, possible, percent: Math.round((done / possible) * 100) };
  }, [activeActivities, activityLogs, last7Dates]);

  const bestStreak = useMemo(() => {
    return activeActivities.reduce(
      (max, act) => Math.max(max, computeStreak(act.id, activityLogs)),
      0
    );
  }, [activeActivities, activityLogs]);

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
        labels: last7Dates.map((d) => formatShortDate(d)),
        datasets: [
          {
            label: 'Completed',
            data: last7Dates.map((d) => {
              const ids = activityLogs[d] ?? [];
              return activeActivities.filter((a) => ids.includes(a.id)).length;
            }),
            backgroundColor: last7Dates.map((d) =>
              d === selectedDate
                ? accentHex
                : isLight
                  ? '#DDD6FE'
                  : 'rgba(168, 85, 247, 0.36)'
            ),
            borderRadius: 6,
            maxBarThickness: 38,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                `${ctx.parsed.y ?? 0} of ${activeActivities.length} completed`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { family: 'DM Sans, sans-serif', size: 12 } },
          },
          y: {
            beginAtZero: true,
            suggestedMax: Math.max(activeActivities.length, 3),
            grid: { color: gridColor },
            ticks: {
              stepSize: 1,
              color: tickColor,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
        },
      },
    };
  }, [last7Dates, activityLogs, activeActivities, selectedDate, isLight, accentHex]);

  const historyRows = useMemo(() => {
    return Object.entries(activityLogs)
      .filter(([, ids]) => ids.length > 0)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 30);
  }, [activityLogs]);

  const handleExportCSV = () => {
    const rows: (string | number)[][] = [];
    for (const [dateKey, ids] of Object.entries(activityLogs).sort(([a], [b]) =>
      b.localeCompare(a)
    )) {
      for (const id of ids) {
        const act = activities.find((a) => a.id === id);
        if (act) {
          rows.push([dateKey, act.title, act.type, act.category, act.timeSlot, act.durationMinutes]);
        }
      }
    }
    if (rows.length === 0) {
      onNotify('info', 'No activity history to export yet.');
      return;
    }
    exportToCSV(
      'daily-activity-history.csv',
      ['Date', 'Activity', 'Type', 'Category', 'Time Slot', 'Duration (min)'],
      rows
    );
    onNotify('success', 'Exported activity history to CSV.');
  };

  return (
    <div className="space-y-6 animate-view-in">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">
            {selectedDate === getTodayISO() ? "Today's Progress" : formatShortDate(selectedDate)}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {dailyDoneCount}/{activeActivities.length}
            </span>
            <span className="font-mono-num text-xs text-[var(--accent-secondary)]">
              {dailyPercent}%
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-input)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${dailyPercent}%`, backgroundColor: accentHex }}
            />
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Weekly Consistency (7 days)</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {weeklyTotals.percent}%
            </span>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              {weeklyTotals.done}/{weeklyTotals.possible} check-ins
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-input)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${weeklyTotals.percent}%`, backgroundColor: accentHex }}
            />
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Best Active Streak</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {bestStreak}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {bestStreak === 1 ? 'day in a row' : 'days in a row'}
            </span>
          </div>
          <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
            {activeActivities.length} active routines &amp; habits tracked
          </p>
        </div>
      </section>

      {/* Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setActiveTab('checklist')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'checklist'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Daily Checklist
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'history'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Activity History
            </button>
          </div>

          {activeTab === 'checklist' && (
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              {(['All', ...ACTIVITY_TYPES] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-[var(--bg-surface-hover)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            max={getTodayISO()}
            onChange={(e) => setSelectedDate(e.target.value || getTodayISO())}
            aria-label="Select tracking date"
            className="field-input w-auto py-1.5 text-xs font-mono-num"
          />
          <button
            type="button"
            onClick={handleExportCSV}
            className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </section>

      {activeActivities.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No daily routines or habits yet"
          description="Add your morning routine, study habits, or daily fitness activities to build consistent streaks."
          actionLabel="Add First Activity"
          onAction={openNewModal}
        />
      ) : activeTab === 'checklist' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Checklist & 7-Day Matrix */}
          <div className="surface-card overflow-hidden xl:col-span-8">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Habits &amp; Routines
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Click any day cell to log or undo completion
                </p>
              </div>
              <button
                type="button"
                onClick={openNewModal}
                className="btn-accent inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Activity
              </button>
            </div>

            {filteredActivities.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                No {typeFilter.toLowerCase()} items found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                      <th className="text-left font-medium px-5 py-3 min-w-[210px]">
                        Activity
                      </th>
                      {last7Dates.map((d) => {
                        const dayObj = new Date(`${d}T00:00:00`);
                        const label = dayObj.toLocaleDateString(undefined, { weekday: 'short' });
                        const isSelected = d === selectedDate;
                        return (
                          <th
                            key={d}
                            className={`text-center font-medium px-1.5 py-3 whitespace-nowrap ${
                              isSelected ? 'text-[var(--accent-secondary)]' : ''
                            }`}
                          >
                            <div>{label.slice(0, 2)}</div>
                            <div className="font-mono-num text-[11px] opacity-80">
                              {dayObj.getDate()}
                            </div>
                          </th>
                        );
                      })}
                      <th className="text-right font-medium px-4 py-3 whitespace-nowrap">
                        Streak
                      </th>
                      <th className="text-right font-medium px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredActivities.map((act) => {
                      const streak = computeStreak(act.id, activityLogs);
                      return (
                        <tr
                          key={act.id}
                          className="hover:bg-[var(--bg-surface-hover)]/60 transition-colors"
                        >
                          <td className="px-5 py-3">
                            <div className="font-medium text-[var(--text-primary)]">
                              {act.title}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] mt-0.5 font-mono-num">
                              {act.type} · {act.category} · {act.timeSlot || 'Anytime'} ·{' '}
                              {act.durationMinutes}m
                            </div>
                          </td>
                          {last7Dates.map((d) => {
                            const checked = activityLogs[d]?.includes(act.id) ?? false;
                            return (
                              <td key={d} className="text-center px-1.5 py-3">
                                <button
                                  type="button"
                                  onClick={() => onToggleCompletion(act.id, d)}
                                  aria-label={`Mark ${act.title} ${checked ? 'incomplete' : 'complete'} on ${formatShortDate(d)}`}
                                  className={`w-7 h-7 mx-auto rounded-md border flex items-center justify-center transition-colors ${
                                    checked
                                      ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                      : 'border-[var(--border-strong)] hover:border-[var(--accent)]'
                                  }`}
                                >
                                  {checked && <Check className="w-3.5 h-3.5" />}
                                </button>
                              </td>
                            );
                          })}
                          <td className="text-right px-4 py-3 font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                            {streak}d
                          </td>
                          <td className="text-right px-4 py-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(act)}
                                aria-label={`Edit ${act.title}`}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(act)}
                                aria-label={`Delete ${act.title}`}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-rose-400 hover:bg-[var(--bg-surface-hover)]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Weekly Chart */}
          <div className="surface-card p-5 xl:col-span-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              7-Day Completion Trend
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 mb-4">
              Activities finished per day
            </p>
            <ChartCanvas
              config={chartConfig}
              className="h-64 w-full"
              ariaLabel="Weekly daily activity completion bar chart"
            />
          </div>
        </div>
      ) : (
        /* History Tab */
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Activity Log History
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Recent days with completed routines and habits
            </p>
          </div>
          {historyRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--text-muted)]">
              No completed logs recorded yet. Check off an activity to build your history.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {historyRows.map(([dateKey, ids]) => {
                const matchedNames = ids
                  .map((id) => activities.find((a) => a.id === id)?.title)
                  .filter(Boolean) as string[];
                const totalMins = ids.reduce((sum, id) => {
                  const act = activities.find((a) => a.id === id);
                  return sum + (act?.durationMinutes ?? 0);
                }, 0);
                return (
                  <li
                    key={dateKey}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)] font-mono-num">
                        {formatShortDate(dateKey)}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                        {matchedNames.length > 0
                          ? matchedNames.join(' · ')
                          : 'Deleted activity records'}
                      </div>
                    </div>
                    <div className="text-xs font-mono-num text-[var(--text-muted)] whitespace-nowrap shrink-0">
                      {matchedNames.length} completed · {totalMins}m logged
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Activity' : 'New Daily Activity'}
        subtitle="Track daily routines, habits, or recurring personal blocks."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Activity Name
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Morning walk & stretch"
              className="field-input"
              maxLength={80}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ActivityType)}
                className="field-input"
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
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
                {ACTIVITY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Preferred Time
              </label>
              <input
                type="time"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="field-input font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={600}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="field-input font-mono-num"
                required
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
            <button
              type="submit"
              className="btn-accent px-4 py-2 text-sm font-medium rounded-lg"
            >
              {editing ? 'Save Changes' : 'Add Activity'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteActivity(deleteTarget.id);
            onNotify('info', `Removed "${deleteTarget.title}".`);
          }
        }}
        title="Delete activity?"
        description={`Remove "${deleteTarget?.title ?? ''}" from your daily checklist? Past check-in logs for this item will also be cleared.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
