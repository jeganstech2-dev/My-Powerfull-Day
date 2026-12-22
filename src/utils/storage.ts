import type {
  DashboardData,
  GradeRule,
  GradeScale,
  Subject,
} from '../types/dashboard';

export const STORAGE_KEY = 'my_personal_dashboard_v2';
export const LEGACY_STORAGE_KEY = 'my_personal_dashboard_v1';
export const SCHEMA_VERSION = 2;

export const GRADE_RULES: Record<GradeScale, GradeRule[]> = {
  '10': [
    { letter: 'O', minPercent: 90, points: 10 },
    { letter: 'A+', minPercent: 80, points: 9 },
    { letter: 'A', minPercent: 70, points: 8 },
    { letter: 'B+', minPercent: 60, points: 7 },
    { letter: 'B', minPercent: 55, points: 6 },
    { letter: 'C', minPercent: 50, points: 5 },
    { letter: 'P', minPercent: 40, points: 4 },
    { letter: 'F', minPercent: 0, points: 0 },
  ],
  '4': [
    { letter: 'A', minPercent: 90, points: 4.0 },
    { letter: 'A-', minPercent: 85, points: 3.7 },
    { letter: 'B+', minPercent: 80, points: 3.3 },
    { letter: 'B', minPercent: 75, points: 3.0 },
    { letter: 'B-', minPercent: 70, points: 2.7 },
    { letter: 'C+', minPercent: 65, points: 2.3 },
    { letter: 'C', minPercent: 60, points: 2.0 },
    { letter: 'D', minPercent: 50, points: 1.0 },
    { letter: 'F', minPercent: 0, points: 0.0 },
  ],
};

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  return toLocalISO(now);
}

export function toLocalISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function addDaysISO(days: number, fromDate = new Date()): string {
  const copy = new Date(fromDate);
  copy.setDate(copy.getDate() + days);
  return toLocalISO(copy);
}

export function getLastNDatesISO(n: number): string[] {
  const dates: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    dates.push(addDaysISO(-i));
  }
  return dates;
}

export function formatShortDate(iso: string): string {
  if (!iso) return 'No date';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatLongDate(iso: string): string {
  if (!iso) return 'No date';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthLabel(ym: string): string {
  if (!ym || !ym.includes('-')) return ym;
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  if (Number.isNaN(d.getTime())) return ym;
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export function getDaysRemaining(targetISO: string): number {
  if (!targetISO) return 9999;
  const today = new Date(`${getTodayISO()}T00:00:00`);
  const target = new Date(`${targetISO}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 9999;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatRelativeDay(iso: string): string {
  const diff = getDaysRemaining(iso);
  if (diff === 9999) return 'No deadline';
  if (diff < -1) return `${Math.abs(diff)}d overdue`;
  if (diff === -1) return 'Yesterday';
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff <= 14) return `In ${diff}d`;
  return formatShortDate(iso);
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safe < 0 ? `-${symbol}${abs}` : `${symbol}${abs}`;
}

export function deriveGrade(
  marksObtained: number,
  maxMarks: number,
  scale: GradeScale
): { grade: string; gradePoint: number; percent: number } {
  const safeMax = maxMarks > 0 ? maxMarks : 100;
  const pct = Math.max(0, Math.min(100, (marksObtained / safeMax) * 100));
  const rules = GRADE_RULES[scale];
  const matched = rules.find((r) => pct >= r.minPercent) ?? rules[rules.length - 1];
  return { grade: matched.letter, gradePoint: matched.points, percent: pct };
}

export function calculateSGPA(subjects: Subject[], scale: GradeScale): {
  sgpa: number;
  totalCredits: number;
  maxScale: number;
  averagePercent: number;
} {
  const maxScale = scale === '10' ? 10 : 4;
  if (subjects.length === 0) {
    return { sgpa: 0, totalCredits: 0, maxScale, averagePercent: 0 };
  }
  let weightedPoints = 0;
  let totalCredits = 0;
  let pctSum = 0;
  let pctCount = 0;

  for (const subj of subjects) {
    const credits = Math.max(0, Number(subj.credits) || 0);
    const derived = deriveGrade(subj.marksObtained, subj.maxMarks, scale);
    const gp = subj.customGradePoint
      ? Math.max(0, Math.min(maxScale, Number(subj.gradePoint) || 0))
      : derived.gradePoint;
    if (credits > 0) {
      weightedPoints += credits * gp;
      totalCredits += credits;
    }
    if (subj.maxMarks > 0) {
      pctSum += derived.percent;
      pctCount += 1;
    }
  }

  return {
    sgpa: totalCredits > 0 ? weightedPoints / totalCredits : 0,
    totalCredits,
    maxScale,
    averagePercent: pctCount > 0 ? pctSum / pctCount : 0,
  };
}

export function createEmptyDashboardData(): DashboardData {
  return {
    version: SCHEMA_VERSION,
    profile: {
      name: '',
      role: '',
      currency: '₹',
      semesterLabel: '',
      dailyActivityTarget: 0,
    },
    preferences: {
      mode: 'dark',
      accent: 'purple',
      gradeScale: '10',
    },
    tasks: [],
    activities: [],
    activityLogs: {},
    transactions: [],
    subjects: [],
    assignments: [],
    exams: [],
    goals: [],
    notes: [],
  };
}

export function isValidDashboardData(raw: unknown): raw is Partial<DashboardData> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  const arrayKeys = [
    'tasks',
    'activities',
    'transactions',
    'subjects',
    'assignments',
    'exams',
    'goals',
    'notes',
  ];
  for (const key of arrayKeys) {
    if (key in obj && !Array.isArray(obj[key])) return false;
  }
  if ('activityLogs' in obj && (typeof obj.activityLogs !== 'object' || obj.activityLogs === null || Array.isArray(obj.activityLogs))) {
    return false;
  }
  return true;
}

export function normalizeDashboardData(raw: Partial<DashboardData>): DashboardData {
  const base = createEmptyDashboardData();
  return {
    version: SCHEMA_VERSION,
    profile: {
      ...base.profile,
      ...(raw.profile && typeof raw.profile === 'object' ? raw.profile : {}),
    },
    preferences: {
      ...base.preferences,
      ...(raw.preferences && typeof raw.preferences === 'object' ? raw.preferences : {}),
    },
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    activities: Array.isArray(raw.activities) ? raw.activities : [],
    activityLogs:
      raw.activityLogs && typeof raw.activityLogs === 'object' && !Array.isArray(raw.activityLogs)
        ? raw.activityLogs
        : {},
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
    assignments: Array.isArray(raw.assignments) ? raw.assignments : [],
    exams: Array.isArray(raw.exams) ? raw.exams : [],
    goals: Array.isArray(raw.goals)
      ? raw.goals.map((g) => ({
          ...g,
          measurableTarget: typeof g.measurableTarget === 'string' ? g.measurableTarget : '',
          milestones: Array.isArray(g.milestones) ? g.milestones : [],
        }))
      : [],
    notes: Array.isArray(raw.notes) ? raw.notes : [],
  };
}

export function loadDashboardData(): DashboardData | null {
  try {
    // Clean up legacy seeded demo data key once so the user starts fresh
    if (localStorage.getItem(LEGACY_STORAGE_KEY)) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isValidDashboardData(parsed)) return null;
    return normalizeDashboardData(parsed);
  } catch {
    return null;
  }
}

export function saveDashboardData(data: DashboardData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToCSV(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const escapeCell = (value: string | number | boolean | null | undefined): string => {
    const str = value === null || value === undefined ? '' : String(value);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  downloadFile(filename, lines.join('\n'), 'text/csv;charset=utf-8;');
}

export function computeStreak(activityId: string, logs: Record<string, string[]>): number {
  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const dateKey = addDaysISO(-i);
    const done = logs[dateKey]?.includes(activityId) ?? false;
    if (done) {
      streak += 1;
    } else if (i === 0) {
      // Allow today not yet checked without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Transport',
  'Education',
  'Rent & Bills',
  'Shopping',
  'Health',
  'Entertainment',
  'Subscriptions',
  'Other',
];

export const INCOME_CATEGORIES = [
  'Allowance',
  'Part-Time Job',
  'Freelance',
  'Scholarship',
  'Investments',
  'Gift',
  'Other',
];

export const NOTE_CATEGORIES = [
  'Personal',
  'Study',
  'Work',
  'Finance',
  'Ideas',
  'Journal',
];

export const TASK_CATEGORIES = [
  'General',
  'Study',
  'Personal',
  'Work',
  'Finance',
  'Health',
];
