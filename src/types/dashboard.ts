export type NavSection =
  | 'overview'
  | 'daily'
  | 'finance'
  | 'student'
  | 'goals'
  | 'notes'
  | 'tasks'
  | 'settings';

export type ThemeMode = 'dark' | 'midnight' | 'light';
export type AccentColor = 'purple' | 'indigo' | 'emerald' | 'rose';
export type GradeScale = '10' | '4';
export type PriorityLevel = 'Low' | 'Medium' | 'High';

export interface UserProfile {
  name: string;
  role: string;
  currency: string;
  semesterLabel: string;
  dailyActivityTarget: number;
}

export interface ThemePreferences {
  mode: ThemeMode;
  accent: AccentColor;
  gradeScale: GradeScale;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  priority: PriorityLevel;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:MM
  estimatedMinutes: number;
  category: string;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

export type ActivityType = 'Routine' | 'Habit' | 'Activity';

export interface DailyActivity {
  id: string;
  title: string;
  type: ActivityType;
  category: string;
  timeSlot: string; // e.g. "07:00"
  durationMinutes: number;
  active: boolean;
  createdAt: string;
}

/** Map of YYYY-MM-DD -> array of completed DailyActivity IDs */
export type ActivityLogMap = Record<string, string[]>;

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  notes: string;
  createdAt: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  credits: number;
  instructor: string;
  semester: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
  gradePoint: number;
  customGradePoint: boolean;
}

export interface Assignment {
  id: string;
  subjectId: string;
  title: string;
  dueDate: string;
  priority: PriorityLevel;
  status: 'Pending' | 'Completed';
  notes: string;
}

export interface Exam {
  id: string;
  subjectId: string;
  title: string;
  date: string;
  time: string;
  room: string;
  syllabus: string;
}

export interface GoalMilestone {
  id: string;
  text: string;
  completed: boolean;
}

export type GoalCategory =
  | 'Personal'
  | 'Professional'
  | 'Academic'
  | 'Finance'
  | 'Health'
  | 'Learning';

export interface Goal {
  id: string;
  title: string;
  description: string;
  type: GoalCategory;
  priority: PriorityLevel;
  targetDate: string;
  measurableTarget: string;
  progress: number; // 0..100
  milestones: GoalMilestone[];
  createdAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: string;
  pinned: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface DashboardData {
  version: number;
  profile: UserProfile;
  preferences: ThemePreferences;
  tasks: TaskItem[];
  activities: DailyActivity[];
  activityLogs: ActivityLogMap;
  transactions: Transaction[];
  subjects: Subject[];
  assignments: Assignment[];
  exams: Exam[];
  goals: Goal[];
  notes: NoteItem[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface GradeRule {
  letter: string;
  minPercent: number;
  points: number;
}
