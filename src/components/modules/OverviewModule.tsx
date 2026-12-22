import { useEffect, useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckSquare,
  GraduationCap,
  NotebookPen,
  Target,
  Wallet,
} from 'lucide-react';
import type { DashboardData, NavSection } from '../../types/dashboard';
import {
  calculateSGPA,
  formatCurrency,
  formatMonthLabel,
  formatRelativeDay,
  getCurrentMonthISO,
  getDaysRemaining,
  getLastNDatesISO,
  getTodayISO,
} from '../../utils/storage';
import { ChartCanvas } from '../ui/ChartCanvas';

export type OverviewQuickAction =
  | 'goal'
  | 'expense'
  | 'income'
  | 'task'
  | 'note'
  | 'activity'
  | 'subject';

interface OverviewModuleProps {
  data: DashboardData;
  onNavigate: (section: NavSection) => void;
  onQuickAction: (target: OverviewQuickAction) => void;
  onToggleActivityToday: (activityId: string) => void;
  onToggleTask: (taskId: string) => void;
}

export function OverviewModule({
  data,
  onNavigate,
  onQuickAction,
  onToggleActivityToday,
  onToggleTask,
}: OverviewModuleProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isLight = data.preferences.mode === 'light';
  const accentColor =
    data.preferences.accent === 'indigo'
      ? '#6366F1'
      : data.preferences.accent === 'emerald'
        ? '#10B981'
        : data.preferences.accent === 'rose'
          ? '#EC4899'
          : '#A855F7';
  const accentSecondary =
    data.preferences.accent === 'indigo'
      ? '#A5B4FC'
      : data.preferences.accent === 'emerald'
        ? '#6EE7B7'
        : data.preferences.accent === 'rose'
          ? '#F9A8D4'
          : '#C4B5FD';

  const gridColor = isLight ? 'rgba(20, 17, 29, 0.08)' : 'rgba(196, 181, 253, 0.09)';
  const tickColor = isLight ? '#4E4761' : '#9B94B0';

  const greeting = useMemo(() => {
    const hr = now.getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  }, [now]);

  const todayISO = getTodayISO();
  const currentMonth = getCurrentMonthISO();
  const currency = data.profile.currency || '₹';

  // Daily activity summary
  const activeActivities = useMemo(
    () => data.activities.filter((a) => a.active),
    [data.activities]
  );
  const completedTodayIds = data.activityLogs[todayISO] ?? [];
  const completedTodayCount = activeActivities.filter((a) =>
    completedTodayIds.includes(a.id)
  ).length;
  const dailyPercent =
    activeActivities.length > 0
      ? Math.round((completedTodayCount / activeActivities.length) * 100)
      : 0;

  // Task summary
  const totalTasks = data.tasks.length;
  const completedTasks = data.tasks.filter((t) => t.completed).length;
  const pendingTasks = totalTasks - completedTasks;
  const taskPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Finance summary (Total Income - Total Expenses = Remaining Balance)
  const totalIncome = data.transactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpenses = data.transactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const remainingBalance = totalIncome - totalExpenses;

  const monthTransactions = useMemo(
    () => data.transactions.filter((tx) => tx.date.startsWith(currentMonth)),
    [data.transactions, currentMonth]
  );

  // Study summary
  const sgpaStats = useMemo(
    () => calculateSGPA(data.subjects, data.preferences.gradeScale),
    [data.subjects, data.preferences.gradeScale]
  );
  const completedAssignments = data.assignments.filter((a) => a.status === 'Completed').length;
  const studyProgress =
    data.assignments.length > 0
      ? Math.round((completedAssignments / data.assignments.length) * 100)
      : Math.round(sgpaStats.averagePercent);

  // Goals summary
  const activeGoalsList = data.goals.filter((g) => g.progress < 100);
  const activeGoalsCount = activeGoalsList.length;
  const completedGoalsCount = data.goals.filter((g) => g.progress >= 100).length;
  const avgGoalProgress = useMemo(() => {
    if (data.goals.length === 0) return 0;
    const total = data.goals.reduce((sum, g) => sum + g.progress, 0);
    return Math.round(total / data.goals.length);
  }, [data.goals]);

  // Upcoming deadlines (Tasks + Assignments + Exams)
  const upcomingDeadlines = useMemo(() => {
    const list: {
      id: string;
      title: string;
      kind: 'Task' | 'Assignment' | 'Exam';
      date: string;
      section: NavSection;
      taskId?: string;
      meta: string;
    }[] = [];

    for (const t of data.tasks) {
      if (!t.completed && t.dueDate) {
        list.push({
          id: `t-${t.id}`,
          taskId: t.id,
          title: t.title,
          kind: 'Task',
          date: t.dueDate,
          section: 'tasks',
          meta: `${t.priority} priority`,
        });
      }
    }

    for (const a of data.assignments) {
      if (a.status !== 'Completed' && a.dueDate) {
        const sub = data.subjects.find((s) => s.id === a.subjectId);
        list.push({
          id: `a-${a.id}`,
          title: a.title,
          kind: 'Assignment',
          date: a.dueDate,
          section: 'student',
          meta: sub ? sub.code : 'Subject',
        });
      }
    }

    for (const e of data.exams) {
      if (e.date && getDaysRemaining(e.date) >= 0) {
        const sub = data.subjects.find((s) => s.id === e.subjectId);
        list.push({
          id: `e-${e.id}`,
          title: e.title,
          kind: 'Exam',
          date: e.date,
          section: 'student',
          meta: sub ? `${sub.code} · ${e.time || 'Scheduled'}` : e.time || 'Scheduled',
        });
      }
    }

    return list.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  }, [data.tasks, data.assignments, data.exams, data.subjects]);

  // Chart 1: Last 6 months Income vs Expense
  const cashFlowConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }

    const incomeSeries = months.map((m) =>
      data.transactions
        .filter((tx) => tx.type === 'income' && tx.date.startsWith(m))
        .reduce((sum, tx) => sum + tx.amount, 0)
    );
    const expenseSeries = months.map((m) =>
      data.transactions
        .filter((tx) => tx.type === 'expense' && tx.date.startsWith(m))
        .reduce((sum, tx) => sum + tx.amount, 0)
    );

    return {
      type: 'bar',
      data: {
        labels: months.map((m) => formatMonthLabel(m).split(' ')[0]),
        datasets: [
          {
            label: 'Income',
            data: incomeSeries,
            backgroundColor: accentColor,
            borderRadius: 6,
            maxBarThickness: 26,
          },
          {
            label: 'Expenses',
            data: expenseSeries,
            backgroundColor: isLight ? '#CBD5E1' : 'rgba(196, 181, 253, 0.34)',
            borderRadius: 6,
            maxBarThickness: 26,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              color: tickColor,
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              font: { family: 'DM Sans, sans-serif', size: 12 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                `${ctx.dataset.label}: ${formatCurrency(Number(ctx.parsed.y ?? 0), currency)}`,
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
            grid: { color: gridColor },
            ticks: {
              color: tickColor,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
        },
      },
    };
  }, [data.transactions, now, accentColor, isLight, tickColor, gridColor, currency]);

  // Chart 2: Last 7 days activity completion
  const activityTrendConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const dates = getLastNDatesISO(7);
    const totalActive = activeActivities.length || 1;
    const labels = dates.map((d) => {
      const parsed = new Date(`${d}T00:00:00`);
      return parsed.toLocaleDateString(undefined, { weekday: 'short' });
    });
    const counts = dates.map((d) => {
      const ids = data.activityLogs[d] ?? [];
      return activeActivities.filter((a) => ids.includes(a.id)).length;
    });

    return {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Completed',
            data: counts,
            backgroundColor: dates.map((d) =>
              d === todayISO ? accentColor : isLight ? '#DDD6FE' : 'rgba(168, 85, 247, 0.36)'
            ),
            borderRadius: 6,
            maxBarThickness: 32,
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
              label: (ctx) => `${ctx.parsed.y ?? 0} / ${activeActivities.length} completed`,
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
            suggestedMax: totalActive,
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
  }, [activeActivities, data.activityLogs, todayISO, accentColor, isLight, tickColor, gridColor]);

  // Chart 3: Expense Breakdown Doughnut
  const expenseCategories = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const tx of monthTransactions) {
      if (tx.type === 'expense') {
        totals[tx.category] = (totals[tx.category] ?? 0) + tx.amount;
      }
    }
    return Object.entries(totals).sort((a, b) => b[1] - a[1]);
  }, [monthTransactions]);

  const expenseDoughnutConfig = useMemo<ChartConfiguration<'doughnut'>>(() => {
    const palette = [
      accentColor,
      accentSecondary,
      '#6366F1',
      '#10B981',
      '#F59E0B',
      '#EC4899',
      '#64748B',
    ];
    return {
      type: 'doughnut',
      data: {
        labels: expenseCategories.map(([cat]) => cat),
        datasets: [
          {
            data: expenseCategories.map(([, val]) => val),
            backgroundColor: expenseCategories.map((_, idx) => palette[idx % palette.length]),
            borderWidth: 0,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: tickColor,
              boxWidth: 9,
              boxHeight: 9,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 12,
              font: { family: 'DM Sans, sans-serif', size: 11 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                `${ctx.label}: ${formatCurrency(Number(ctx.parsed ?? 0), currency)}`,
            },
          },
        },
      },
    };
  }, [expenseCategories, accentColor, accentSecondary, tickColor, currency]);

  const dateDisplay = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const timeDisplay = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const displayName = data.profile.name.trim();
  const hasAnyData =
    data.tasks.length > 0 ||
    data.activities.length > 0 ||
    data.transactions.length > 0 ||
    data.subjects.length > 0 ||
    data.goals.length > 0 ||
    data.notes.length > 0;

  return (
    <div className="space-y-6 animate-view-in">
      {/* Welcome & Live Clock + Quick Actions */}
      <section className="surface-card p-6 flex flex-col gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
            <span>{dateDisplay}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-[var(--accent-secondary)]">{timeDisplay}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--text-primary)]">
            {displayName ? `${greeting}, ${displayName}` : `${greeting} — Welcome`}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            {hasAnyData
              ? `${activeGoalsCount} active goals · ${pendingTasks} pending tasks · ${completedTodayCount} of ${activeActivities.length} habits checked off today.`
              : 'Your workspace is empty and ready. Use the quick actions below to add your first goal, transaction, task, or note.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onQuickAction('goal')}
            className="btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <Target className="w-3.5 h-3.5" />
            Add Goal
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('expense')}
            className="btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
            Add Expense
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('income')}
            className="btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
            Add Income
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('task')}
            className="btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Add Task
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('note')}
            className="btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <NotebookPen className="w-3.5 h-3.5" />
            Add Note
          </button>
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="surface-card p-5 text-left hover:bg-[var(--bg-surface-hover)] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Remaining Balance</span>
            <Wallet className="w-4 h-4 text-[var(--accent-secondary)]" />
          </div>
          <div className="mt-3">
            <span
              className={`font-mono-num text-2xl font-semibold ${
                remainingBalance < 0 ? 'text-rose-400' : 'text-[var(--text-primary)]'
              }`}
            >
              {formatCurrency(remainingBalance, currency)}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono-num">
            <span className="text-emerald-400">In {formatCurrency(totalIncome, currency)}</span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
            <span className="text-rose-400">Out {formatCurrency(totalExpenses, currency)}</span>
          </div>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            {data.transactions.length === 0
              ? 'No transactions recorded'
              : `${data.transactions.length} transactions total`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('goals')}
          className="surface-card p-5 text-left hover:bg-[var(--bg-surface-hover)] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Active Goals</span>
            <Target className="w-4 h-4 text-[var(--accent-secondary)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {activeGoalsCount}
            </span>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              {avgGoalProgress}% avg
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-input)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${avgGoalProgress}%`, backgroundColor: accentColor }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
            {data.goals.length === 0
              ? 'No goals created yet'
              : `${completedGoalsCount} completed · ${data.goals.length} total`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="surface-card p-5 text-left hover:bg-[var(--bg-surface-hover)] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Pending Tasks</span>
            <CheckSquare className="w-4 h-4 text-[var(--accent-secondary)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {pendingTasks}
            </span>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              {taskPercent}% done
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-input)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${taskPercent}%`, backgroundColor: accentColor }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
            {totalTasks === 0
              ? 'No tasks added yet'
              : `${completedTasks} completed of ${totalTasks}`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('student')}
          className="surface-card p-5 text-left hover:bg-[var(--bg-surface-hover)] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Study Progress</span>
            <GraduationCap className="w-4 h-4 text-[var(--accent-secondary)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {studyProgress}%
            </span>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              SGPA {sgpaStats.sgpa.toFixed(2)}
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[var(--bg-input)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${studyProgress}%`, backgroundColor: accentColor }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
            {data.subjects.length === 0
              ? 'No subjects added yet'
              : `${data.subjects.length} subjects · ${completedAssignments}/${data.assignments.length} assignments`}
          </p>
        </button>
      </section>

      {/* Analytics Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="surface-card p-5 lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Income vs Expenses
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Last 6 months cash flow</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs text-[var(--accent-secondary)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              Finances <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data.transactions.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4">
              <Wallet className="w-6 h-6 text-[var(--text-muted)] mb-2" />
              <p className="text-sm text-[var(--text-secondary)]">No financial records yet</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Add income or expenses to see your monthly cash flow.
              </p>
              <div className="flex items-center gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => onQuickAction('income')}
                  className="text-xs font-medium text-emerald-400 hover:underline"
                >
                  Add Income
                </button>
                <span className="text-[var(--text-muted)]">·</span>
                <button
                  type="button"
                  onClick={() => onQuickAction('expense')}
                  className="text-xs font-medium text-[var(--accent-secondary)] hover:underline"
                >
                  Add Expense
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-[220px]">
              <ChartCanvas
                config={cashFlowConfig}
                className="h-56 w-full"
                ariaLabel="Six-month income versus expenses chart"
              />
            </div>
          )}
        </div>

        <div className="surface-card p-5 lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Daily Activity Trend
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {dailyPercent}% completed today
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="text-xs text-[var(--accent-secondary)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              Tracker <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {activeActivities.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4">
              <Activity className="w-6 h-6 text-[var(--text-muted)] mb-2" />
              <p className="text-sm text-[var(--text-secondary)]">No habits tracked yet</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Create daily habits to monitor your weekly consistency.
              </p>
              <button
                type="button"
                onClick={() => onQuickAction('activity')}
                className="mt-4 text-xs font-medium text-[var(--accent-secondary)] hover:underline"
              >
                Add Habit
              </button>
            </div>
          ) : (
            <div className="flex-1 min-h-[220px]">
              <ChartCanvas
                config={activityTrendConfig}
                className="h-56 w-full"
                ariaLabel="Seven-day daily activity completion chart"
              />
            </div>
          )}
        </div>

        <div className="surface-card p-5 lg:col-span-3 flex flex-col">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Expense Split
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {formatMonthLabel(currentMonth)}
            </p>
          </div>
          {expenseCategories.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm text-[var(--text-secondary)]">No expenses this month</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Category totals appear here once you log spending.
              </p>
              <button
                type="button"
                onClick={() => onQuickAction('expense')}
                className="mt-4 text-xs font-medium text-[var(--accent-secondary)] hover:underline"
              >
                Add Expense
              </button>
            </div>
          ) : (
            <div className="flex-1 min-h-[220px]">
              <ChartCanvas
                config={expenseDoughnutConfig}
                className="h-56 w-full"
                ariaLabel="Monthly expense breakdown by category"
              />
            </div>
          )}
        </div>
      </section>

      {/* Actionable Lists Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Today's Routine */}
        <div className="surface-card p-5 lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Today&apos;s Habits
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {completedTodayCount} of {activeActivities.length} done
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="text-xs text-[var(--accent-secondary)] hover:underline whitespace-nowrap"
            >
              Manage
            </button>
          </div>

          {activeActivities.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm text-[var(--text-muted)]">No daily habits yet.</p>
              <button
                type="button"
                onClick={() => onQuickAction('activity')}
                className="mt-2.5 text-xs font-medium text-[var(--accent-secondary)] hover:underline"
              >
                Create your first habit
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] flex-1">
              {activeActivities.slice(0, 6).map((act) => {
                const done = completedTodayIds.includes(act.id);
                return (
                  <li key={act.id}>
                    <button
                      type="button"
                      onClick={() => onToggleActivityToday(act.id)}
                      className="w-full py-2.5 flex items-center gap-3 text-left group"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'border-[var(--border-strong)] group-hover:border-[var(--accent)]'
                        }`}
                      >
                        {done && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm truncate ${
                            done
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {act.title}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)] font-mono-num">
                          {act.timeSlot || 'Anytime'} · {act.durationMinutes}m
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Upcoming Deadlines */}
        <div className="surface-card p-5 lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Upcoming Deadlines
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Tasks, assignments, and exams
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs text-[var(--accent-secondary)] hover:underline whitespace-nowrap"
            >
              All tasks
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm text-[var(--text-muted)]">No upcoming deadlines.</p>
              <button
                type="button"
                onClick={() => onQuickAction('task')}
                className="mt-2.5 text-xs font-medium text-[var(--accent-secondary)] hover:underline"
              >
                Add a task
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] flex-1">
              {upcomingDeadlines.map((item) => {
                const daysLeft = getDaysRemaining(item.date);
                const urgent = daysLeft <= 1;
                return (
                  <li
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.taskId ? (
                        <button
                          type="button"
                          onClick={() => onToggleTask(item.taskId!)}
                          aria-label={`Mark ${item.title} completed`}
                          className="w-5 h-5 rounded-md border border-[var(--border-strong)] hover:border-[var(--accent)] shrink-0"
                        />
                      ) : (
                        <span className="w-5 h-5 flex items-center justify-center text-[var(--text-muted)] shrink-0">
                          <GraduationCap className="w-4 h-4" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigate(item.section)}
                        className="text-left min-w-0"
                      >
                        <span className="block text-sm text-[var(--text-primary)] truncate hover:text-[var(--accent-secondary)] transition-colors">
                          {item.title}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)] truncate">
                          {item.kind} · {item.meta}
                        </span>
                      </button>
                    </div>
                    <span
                      className={`text-xs font-mono-num whitespace-nowrap shrink-0 ${
                        daysLeft < 0
                          ? 'text-rose-400'
                          : urgent
                            ? 'text-amber-400'
                            : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {formatRelativeDay(item.date)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Active Goals */}
        <div className="surface-card p-5 lg:col-span-3 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Active Goals
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {activeGoalsCount} active · {avgGoalProgress}% avg
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-xs text-[var(--accent-secondary)] hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          {activeGoalsList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm text-[var(--text-muted)]">No active goals yet.</p>
              <button
                type="button"
                onClick={() => onQuickAction('goal')}
                className="mt-2.5 text-xs font-medium text-[var(--accent-secondary)] hover:underline"
              >
                Add a goal
              </button>
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {activeGoalsList.slice(0, 4).map((goal) => (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => onNavigate('goals')}
                  className="block w-full text-left group"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm text-[var(--text-primary)] truncate group-hover:text-[var(--accent-secondary)] transition-colors">
                      {goal.title}
                    </span>
                    <span className="font-mono-num text-xs text-[var(--accent-secondary)] shrink-0">
                      {goal.progress}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--bg-input)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${goal.progress}%`, backgroundColor: accentColor }}
                    />
                  </div>
                  <span className="block text-xs text-[var(--text-muted)] mt-1">
                    {goal.type} · {formatRelativeDay(goal.targetDate)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
