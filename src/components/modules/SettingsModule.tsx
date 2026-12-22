import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Download,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AccentColor,
  DashboardData,
  GradeScale,
  ThemeMode,
  ThemePreferences,
  UserProfile,
} from '../../types/dashboard';
import {
  downloadFile,
  exportToCSV,
  getTodayISO,
  isValidDashboardData,
  normalizeDashboardData,
} from '../../utils/storage';
import { ConfirmModal } from '../ui/ConfirmModal';

interface SettingsModuleProps {
  data: DashboardData;
  onUpdateProfile: (profile: UserProfile) => void;
  onUpdatePreferences: (prefs: ThemePreferences) => void;
  onImportData: (imported: DashboardData) => void;
  onClearAllData: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const THEME_OPTIONS: { id: ThemeMode; label: string; desc: string; swatch: string }[] = [
  { id: 'dark', label: 'Obsidian Violet', desc: '#08080D canvas · #15121E cards', swatch: '#15121E' },
  { id: 'midnight', label: 'Midnight Slate', desc: '#070B14 canvas · #101726 cards', swatch: '#101726' },
  { id: 'light', label: 'Clean Daylight', desc: '#F5F4F8 canvas · #FFFFFF cards', swatch: '#FFFFFF' },
];

const ACCENT_OPTIONS: { id: AccentColor; label: string; color: string }[] = [
  { id: 'purple', label: 'Purple', color: '#A855F7' },
  { id: 'indigo', label: 'Indigo', color: '#6366F1' },
  { id: 'emerald', label: 'Emerald', color: '#10B981' },
  { id: 'rose', label: 'Rose', color: '#EC4899' },
];

const CURRENCY_OPTIONS = [
  { symbol: '₹', label: 'INR (₹)' },
  { symbol: '$', label: 'USD ($)' },
  { symbol: '€', label: 'EUR (€)' },
  { symbol: '£', label: 'GBP (£)' },
  { symbol: '¥', label: 'JPY (¥)' },
];

export function SettingsModule({
  data,
  onUpdateProfile,
  onUpdatePreferences,
  onImportData,
  onClearAllData,
  onNotify,
}: SettingsModuleProps) {
  const [name, setName] = useState(data.profile.name);
  const [role, setRole] = useState(data.profile.role);
  const [currency, setCurrency] = useState(data.profile.currency);
  const [semesterLabel, setSemesterLabel] = useState(data.profile.semesterLabel);
  const [dailyTarget, setDailyTarget] = useState(String(data.profile.dailyActivityTarget));

  const [clearModalOpen, setClearModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(data.profile.name);
    setRole(data.profile.role);
    setCurrency(data.profile.currency);
    setSemesterLabel(data.profile.semesterLabel);
    setDailyTarget(String(data.profile.dailyActivityTarget));
  }, [data.profile]);

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const targetNum = Math.max(0, Math.min(30, Number(dailyTarget) || 0));
    onUpdateProfile({
      name: name.trim(),
      role: role.trim(),
      currency,
      semesterLabel: semesterLabel.trim(),
      dailyActivityTarget: targetNum,
    });
    onNotify('success', 'Profile preferences saved.');
  };

  const handleExportJSON = () => {
    const filename = `my-personal-dashboard-backup-${getTodayISO()}.json`;
    downloadFile(filename, JSON.stringify(data, null, 2), 'application/json');
    onNotify('success', 'Full JSON backup downloaded.');
  };

  const handleExportTransactionsCSV = () => {
    if (data.transactions.length === 0) {
      onNotify('info', 'No transactions to export.');
      return;
    }
    exportToCSV(
      `transactions-${getTodayISO()}.csv`,
      ['Date', 'Type', 'Title', 'Category', 'Amount', 'Payment Method', 'Notes'],
      data.transactions.map((tx) => [
        tx.date,
        tx.type,
        tx.title,
        tx.category,
        tx.amount,
        tx.paymentMethod,
        tx.notes,
      ])
    );
    onNotify('success', 'Transactions CSV downloaded.');
  };

  const handleExportTasksCSV = () => {
    if (data.tasks.length === 0) {
      onNotify('info', 'No tasks to export.');
      return;
    }
    exportToCSV(
      `tasks-${getTodayISO()}.csv`,
      ['Title', 'Priority', 'Category', 'Due Date', 'Est. Minutes', 'Status'],
      data.tasks.map((t) => [
        t.title,
        t.priority,
        t.category,
        t.dueDate,
        t.estimatedMinutes,
        t.completed ? 'Completed' : 'Pending',
      ])
    );
    onNotify('success', 'Tasks CSV downloaded.');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as unknown;
        if (!isValidDashboardData(parsed)) {
          onNotify('error', 'Invalid backup format. Please select a valid dashboard JSON file.');
          return;
        }
        const normalized = normalizeDashboardData(parsed);
        onImportData(normalized);
        setName(normalized.profile.name);
        setRole(normalized.profile.role);
        setCurrency(normalized.profile.currency);
        setSemesterLabel(normalized.profile.semesterLabel);
        setDailyTarget(String(normalized.profile.dailyActivityTarget));
        onNotify('success', 'Backup restored successfully.');
      } catch {
        onNotify('error', 'Could not read JSON file. Make sure it is valid JSON.');
      }
    };
    reader.onerror = () => {
      onNotify('error', 'Failed to read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const totalRecords =
    data.tasks.length +
    data.activities.length +
    data.transactions.length +
    data.subjects.length +
    data.assignments.length +
    data.exams.length +
    data.goals.length +
    data.notes.length;

  return (
    <div className="space-y-6 max-w-4xl animate-view-in">
      {/* Personal Profile */}
      <section className="surface-card p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Personal Profile
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Customize your greeting name, currency symbol, and academic label.
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="field-input"
                maxLength={50}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Role / Subtitle
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="field-input"
                maxLength={60}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="field-input"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.symbol} value={c.symbol}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Current Semester Label
              </label>
              <input
                type="text"
                value={semesterLabel}
                onChange={(e) => setSemesterLabel(e.target.value)}
                className="field-input"
                maxLength={32}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Daily Activity Goal
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={dailyTarget}
                onChange={(e) => setDailyTarget(e.target.value)}
                className="field-input font-mono-num"
              />
            </div>
          </div>

          <div className="pt-1">
            <button type="submit" className="btn-accent px-4 py-2 text-sm font-medium rounded-lg">
              Save Profile
            </button>
          </div>
        </form>
      </section>

      {/* Theme Preferences */}
      <section className="surface-card p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Theme &amp; Appearance
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Preferences save immediately to your browser.
          </p>
        </div>

        <div>
          <div className="text-xs font-medium text-[var(--text-secondary)] mb-2.5">
            Color Mode
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {THEME_OPTIONS.map((opt) => {
              const active = data.preferences.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onUpdatePreferences({ ...data.preferences, mode: opt.id });
                    onNotify('info', `Switched theme to ${opt.label}.`);
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-input)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-5 h-5 rounded-md border border-white/20 shrink-0"
                      style={{ backgroundColor: opt.swatch }}
                    />
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {opt.label}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-num text-[var(--text-muted)] mt-2">
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-[var(--text-secondary)] mb-2.5">
            Accent Color
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_OPTIONS.map((opt) => {
              const active = data.preferences.accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onUpdatePreferences({ ...data.preferences, accent: opt.id });
                    onNotify('info', `Accent color set to ${opt.label}.`);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: opt.color }}
                  />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-[var(--text-secondary)] mb-2.5">
            Academic Grade Scale (SGPA)
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)]">
            {(['10', '4'] as GradeScale[]).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => {
                  onUpdatePreferences({ ...data.preferences, gradeScale: sc });
                  onNotify('info', `Grade scale set to ${sc}.0.`);
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  data.preferences.gradeScale === sc
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sc}.0 Point Scale
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Data Backup & Storage */}
      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Data Backup &amp; Storage
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              All records live safely in browser LocalStorage ({totalRecords} total entries).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="btn-accent inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-ghost inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportTransactionsCSV}
            className="btn-ghost inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Finances CSV
          </button>

          <button
            type="button"
            onClick={handleExportTasksCSV}
            className="btn-ghost inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Tasks CSV
          </button>
        </div>

        <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-[var(--text-primary)]">
              Clear Application Data
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Permanently erase all records from browser LocalStorage and return to zero.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setClearModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-500/35 text-rose-400 hover:bg-rose-500/10 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Data
          </button>
        </div>
      </section>

      <ConfirmModal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        onConfirm={() => {
          onClearAllData();
          onNotify('info', 'All application data has been cleared.');
        }}
        title="Clear all dashboard data?"
        description="This permanently erases all tasks, habits, transactions, subjects, assignments, exams, goals, and notes from this browser. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Clear Everything"
      />
    </div>
  );
}
