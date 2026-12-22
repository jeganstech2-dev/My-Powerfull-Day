import { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { DailyLifeModule } from './components/modules/DailyLifeModule';
import { FinanceModule } from './components/modules/FinanceModule';
import { GoalsModule } from './components/modules/GoalsModule';
import { NotesModule } from './components/modules/NotesModule';
import {
  OverviewModule,
  type OverviewQuickAction,
} from './components/modules/OverviewModule';
import { SettingsModule } from './components/modules/SettingsModule';
import { StudentModule } from './components/modules/StudentModule';
import { TasksModule } from './components/modules/TasksModule';
import { ToastContainer } from './components/ui/ToastContainer';
import type {
  Assignment,
  DailyActivity,
  DashboardData,
  Exam,
  Goal,
  GradeScale,
  NavSection,
  NoteItem,
  Subject,
  TaskItem,
  ThemePreferences,
  ToastMessage,
  Transaction,
  TransactionType,
  UserProfile,
} from './types/dashboard';
import {
  createEmptyDashboardData,
  createId,
  getTodayISO,
  loadDashboardData,
  saveDashboardData,
} from './utils/storage';

export default function App() {
  const [data, setData] = useState<DashboardData>(() => {
    const existing = loadDashboardData();
    if (existing) return existing;
    const empty = createEmptyDashboardData();
    saveDashboardData(empty);
    return empty;
  });

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [financeCreateType, setFinanceCreateType] = useState<TransactionType>('expense');

  // Signals that trigger create modal/action inside target module
  const [createSignals, setCreateSignals] = useState<Record<NavSection, number>>({
    overview: 0,
    daily: 0,
    finance: 0,
    student: 0,
    goals: 0,
    notes: 0,
    tasks: 0,
    settings: 0,
  });

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist to LocalStorage whenever state changes
  useEffect(() => {
    const ok = saveDashboardData(data);
    if (!ok) {
      notify('error', 'Unable to save to browser storage. Export a JSON backup to prevent data loss.');
    }
  }, [data, notify]);

  // Apply theme & accent attributes to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', data.preferences.mode);
    root.setAttribute('data-accent', data.preferences.accent);
    if (data.preferences.mode === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [data.preferences.mode, data.preferences.accent]);

  const bumpCreateSignal = useCallback((section: NavSection) => {
    setActiveSection(section);
    setCreateSignals((prev) => ({ ...prev, [section]: prev[section] + 1 }));
  }, []);

  const handleTopBarPrimaryAction = useCallback(
    (section: NavSection) => {
      if (section === 'overview') {
        bumpCreateSignal('tasks');
        return;
      }
      bumpCreateSignal(section);
    },
    [bumpCreateSignal]
  );

  const handleOverviewQuickAction = useCallback(
    (target: OverviewQuickAction) => {
      if (target === 'income') {
        setFinanceCreateType('income');
        bumpCreateSignal('finance');
        return;
      }
      if (target === 'expense') {
        setFinanceCreateType('expense');
        bumpCreateSignal('finance');
        return;
      }
      const map: Record<Exclude<OverviewQuickAction, 'income' | 'expense'>, NavSection> = {
        goal: 'goals',
        task: 'tasks',
        activity: 'daily',
        note: 'notes',
        subject: 'student',
      };
      bumpCreateSignal(map[target]);
    },
    [bumpCreateSignal]
  );

  // Tasks handlers
  const handleAddTask = (task: TaskItem) => {
    setData((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
  };
  const handleUpdateTask = (task: TaskItem) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === task.id ? task : t)),
    }));
  };
  const handleDeleteTask = (id: string) => {
    setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  };
  const handleToggleTask = (id: string) => {
    setData((prev) => {
      const nextTasks = prev.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : null,
            }
          : t
      );
      return { ...prev, tasks: nextTasks };
    });
  };

  // Daily Activities handlers
  const handleAddActivity = (act: DailyActivity) => {
    setData((prev) => ({ ...prev, activities: [...prev.activities, act] }));
  };
  const handleUpdateActivity = (act: DailyActivity) => {
    setData((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (a.id === act.id ? act : a)),
    }));
  };
  const handleDeleteActivity = (id: string) => {
    setData((prev) => {
      const nextLogs: DashboardData['activityLogs'] = {};
      for (const [dateKey, ids] of Object.entries(prev.activityLogs)) {
        nextLogs[dateKey] = ids.filter((item) => item !== id);
      }
      return {
        ...prev,
        activities: prev.activities.filter((a) => a.id !== id),
        activityLogs: nextLogs,
      };
    });
  };
  const handleToggleActivityDate = (activityId: string, dateISO: string) => {
    setData((prev) => {
      const existing = prev.activityLogs[dateISO] ?? [];
      const has = existing.includes(activityId);
      const updated = has
        ? existing.filter((id) => id !== activityId)
        : [...existing, activityId];
      return {
        ...prev,
        activityLogs: {
          ...prev.activityLogs,
          [dateISO]: updated,
        },
      };
    });
  };

  // Finance handlers
  const handleAddTransaction = (tx: Transaction) => {
    setData((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
  };
  const handleUpdateTransaction = (tx: Transaction) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((item) => (item.id === tx.id ? tx : item)),
    }));
  };
  const handleDeleteTransaction = (id: string) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((item) => item.id !== id),
    }));
  };

  // Student Hub handlers
  const handleChangeGradeScale = (gradeScale: GradeScale) => {
    setData((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, gradeScale },
    }));
  };
  const handleAddSubject = (subject: Subject) => {
    setData((prev) => ({ ...prev, subjects: [...prev.subjects, subject] }));
  };
  const handleUpdateSubject = (subject: Subject) => {
    setData((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === subject.id ? subject : s)),
    }));
  };
  const handleDeleteSubject = (id: string) => {
    setData((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
      assignments: prev.assignments.map((a) =>
        a.subjectId === id ? { ...a, subjectId: '' } : a
      ),
      exams: prev.exams.map((e) => (e.subjectId === id ? { ...e, subjectId: '' } : e)),
    }));
  };
  const handleAddAssignment = (asg: Assignment) => {
    setData((prev) => ({ ...prev, assignments: [asg, ...prev.assignments] }));
  };
  const handleUpdateAssignment = (asg: Assignment) => {
    setData((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.id === asg.id ? asg : a)),
    }));
  };
  const handleDeleteAssignment = (id: string) => {
    setData((prev) => ({
      ...prev,
      assignments: prev.assignments.filter((a) => a.id !== id),
    }));
  };
  const handleAddExam = (exm: Exam) => {
    setData((prev) => ({ ...prev, exams: [...prev.exams, exm] }));
  };
  const handleUpdateExam = (exm: Exam) => {
    setData((prev) => ({
      ...prev,
      exams: prev.exams.map((e) => (e.id === exm.id ? exm : e)),
    }));
  };
  const handleDeleteExam = (id: string) => {
    setData((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== id),
    }));
  };

  // Goals handlers
  const handleAddGoal = (goal: Goal) => {
    setData((prev) => ({ ...prev, goals: [goal, ...prev.goals] }));
  };
  const handleUpdateGoal = (goal: Goal) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === goal.id ? goal : g)),
    }));
  };
  const handleDeleteGoal = (id: string) => {
    setData((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
  };

  // Notes handlers
  const handleAddNote = (note: NoteItem) => {
    setData((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
  };
  const handleUpdateNote = (note: NoteItem) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === note.id ? note : n)),
    }));
  };
  const handleDeleteNote = (id: string) => {
    setData((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
  };

  // Settings handlers
  const handleUpdateProfile = (profile: UserProfile) => {
    setData((prev) => ({ ...prev, profile }));
  };
  const handleUpdatePreferences = (preferences: ThemePreferences) => {
    setData((prev) => ({ ...prev, preferences }));
  };
  const handleImportData = (imported: DashboardData) => {
    setData(imported);
  };
  const handleClearAllData = () => {
    const fresh = createEmptyDashboardData();
    setData((prev) => ({
      ...fresh,
      profile: prev.profile,
      preferences: prev.preferences,
    }));
  };

  const pendingTasksCount = data.tasks.filter((t) => !t.completed).length;

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        profile={data.profile}
        pendingTasksCount={pendingTasksCount}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          data={data}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActiveSection}
          onPrimaryAction={handleTopBarPrimaryAction}
        />

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeSection === 'overview' && (
            <OverviewModule
              data={data}
              onNavigate={setActiveSection}
              onQuickAction={handleOverviewQuickAction}
              onToggleActivityToday={(actId) => handleToggleActivityDate(actId, getTodayISO())}
              onToggleTask={handleToggleTask}
            />
          )}

          {activeSection === 'daily' && (
            <DailyLifeModule
              activities={data.activities}
              activityLogs={data.activityLogs}
              themeMode={data.preferences.mode}
              accent={data.preferences.accent}
              openCreateSignal={createSignals.daily}
              onAddActivity={handleAddActivity}
              onUpdateActivity={handleUpdateActivity}
              onDeleteActivity={handleDeleteActivity}
              onToggleCompletion={handleToggleActivityDate}
              onNotify={notify}
            />
          )}

          {activeSection === 'finance' && (
            <FinanceModule
              transactions={data.transactions}
              currency={data.profile.currency}
              themeMode={data.preferences.mode}
              accent={data.preferences.accent}
              openCreateSignal={createSignals.finance}
              openCreateType={financeCreateType}
              onAddTransaction={handleAddTransaction}
              onUpdateTransaction={handleUpdateTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onNotify={notify}
            />
          )}

          {activeSection === 'student' && (
            <StudentModule
              subjects={data.subjects}
              assignments={data.assignments}
              exams={data.exams}
              gradeScale={data.preferences.gradeScale}
              semesterLabel={data.profile.semesterLabel}
              themeMode={data.preferences.mode}
              accent={data.preferences.accent}
              openCreateSignal={createSignals.student}
              onChangeGradeScale={handleChangeGradeScale}
              onAddSubject={handleAddSubject}
              onUpdateSubject={handleUpdateSubject}
              onDeleteSubject={handleDeleteSubject}
              onAddAssignment={handleAddAssignment}
              onUpdateAssignment={handleUpdateAssignment}
              onDeleteAssignment={handleDeleteAssignment}
              onAddExam={handleAddExam}
              onUpdateExam={handleUpdateExam}
              onDeleteExam={handleDeleteExam}
              onNotify={notify}
            />
          )}

          {activeSection === 'goals' && (
            <GoalsModule
              goals={data.goals}
              themeMode={data.preferences.mode}
              accent={data.preferences.accent}
              openCreateSignal={createSignals.goals}
              onAddGoal={handleAddGoal}
              onUpdateGoal={handleUpdateGoal}
              onDeleteGoal={handleDeleteGoal}
              onNotify={notify}
            />
          )}

          {activeSection === 'notes' && (
            <NotesModule
              notes={data.notes}
              openCreateSignal={createSignals.notes}
              onAddNote={handleAddNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
              onNotify={notify}
            />
          )}

          {activeSection === 'tasks' && (
            <TasksModule
              tasks={data.tasks}
              openCreateSignal={createSignals.tasks}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onToggleTask={handleToggleTask}
              onNotify={notify}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsModule
              data={data}
              onUpdateProfile={handleUpdateProfile}
              onUpdatePreferences={handleUpdatePreferences}
              onImportData={handleImportData}
              onClearAllData={handleClearAllData}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
