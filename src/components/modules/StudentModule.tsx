import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import {
  Check,
  Download,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AccentColor,
  Assignment,
  Exam,
  GradeScale,
  PriorityLevel,
  Subject,
  ThemeMode,
} from '../../types/dashboard';
import {
  calculateSGPA,
  createId,
  deriveGrade,
  exportToCSV,
  formatRelativeDay,
  formatShortDate,
  getDaysRemaining,
  getTodayISO,
} from '../../utils/storage';
import { ChartCanvas } from '../ui/ChartCanvas';
import { ConfirmModal, Modal } from '../ui/ConfirmModal';
import { EmptyState } from '../ui/EmptyState';

interface StudentModuleProps {
  subjects: Subject[];
  assignments: Assignment[];
  exams: Exam[];
  gradeScale: GradeScale;
  semesterLabel: string;
  themeMode: ThemeMode;
  accent: AccentColor;
  openCreateSignal: number;
  onChangeGradeScale: (scale: GradeScale) => void;
  onAddSubject: (s: Subject) => void;
  onUpdateSubject: (s: Subject) => void;
  onDeleteSubject: (id: string) => void;
  onAddAssignment: (a: Assignment) => void;
  onUpdateAssignment: (a: Assignment) => void;
  onDeleteAssignment: (id: string) => void;
  onAddExam: (e: Exam) => void;
  onUpdateExam: (e: Exam) => void;
  onDeleteExam: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

type StudentTab = 'subjects' | 'assignments' | 'exams';

export function StudentModule({
  subjects,
  assignments,
  exams,
  gradeScale,
  semesterLabel,
  themeMode,
  accent,
  openCreateSignal,
  onChangeGradeScale,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddAssignment,
  onUpdateAssignment,
  onDeleteAssignment,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  onNotify,
}: StudentModuleProps) {
  const [tab, setTab] = useState<StudentTab>('subjects');

  // Subject Modal
  const [subjectModal, setSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subCredits, setSubCredits] = useState('4');
  const [subInstructor, setSubInstructor] = useState('');
  const [subMarks, setSubMarks] = useState('80');
  const [subMaxMarks, setSubMaxMarks] = useState('100');
  const [useCustomGP, setUseCustomGP] = useState(false);
  const [subCustomGP, setSubCustomGP] = useState('9');
  const [subError, setSubError] = useState('');

  // Assignment Modal
  const [assignModal, setAssignModal] = useState(false);
  const [editingAssign, setEditingAssign] = useState<Assignment | null>(null);
  const [asgTitle, setAsgTitle] = useState('');
  const [asgSubjectId, setAsgSubjectId] = useState('');
  const [asgDueDate, setAsgDueDate] = useState(getTodayISO());
  const [asgPriority, setAsgPriority] = useState<PriorityLevel>('Medium');
  const [asgNotes, setAsgNotes] = useState('');
  const [asgError, setAsgError] = useState('');

  // Exam Modal
  const [examModal, setExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [exmTitle, setExmTitle] = useState('');
  const [exmSubjectId, setExmSubjectId] = useState('');
  const [exmDate, setExmDate] = useState(getTodayISO());
  const [exmTime, setExmTime] = useState('09:30');
  const [exmRoom, setExmRoom] = useState('');
  const [exmSyllabus, setExmSyllabus] = useState('');
  const [exmError, setExmError] = useState('');

  // Delete confirmation
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'subject' | 'assignment' | 'exam';
    id: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    if (openCreateSignal > 0) {
      openNewSubject();
    }
  }, [openCreateSignal]);

  const stats = useMemo(
    () => calculateSGPA(subjects, gradeScale),
    [subjects, gradeScale]
  );

  const completedAssignments = assignments.filter((a) => a.status === 'Completed').length;
  const assignProgress =
    assignments.length > 0
      ? Math.round((completedAssignments / assignments.length) * 100)
      : 0;

  const upcomingExams = useMemo(
    () =>
      [...exams]
        .filter((e) => getDaysRemaining(e.date) >= 0)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [exams]
  );

  const openNewSubject = () => {
    setEditingSubject(null);
    setSubCode('');
    setSubName('');
    setSubCredits('4');
    setSubInstructor('');
    setSubMarks('80');
    setSubMaxMarks('100');
    setUseCustomGP(false);
    setSubCustomGP(gradeScale === '10' ? '9' : '3.7');
    setSubError('');
    setSubjectModal(true);
  };

  const openEditSubject = (s: Subject) => {
    setEditingSubject(s);
    setSubCode(s.code);
    setSubName(s.name);
    setSubCredits(String(s.credits));
    setSubInstructor(s.instructor);
    setSubMarks(String(s.marksObtained));
    setSubMaxMarks(String(s.maxMarks));
    setUseCustomGP(s.customGradePoint);
    setSubCustomGP(String(s.gradePoint));
    setSubError('');
    setSubjectModal(true);
  };

  const handleSubjectSubmit = (e: FormEvent) => {
    e.preventDefault();
    const credits = Number(subCredits);
    const marks = Number(subMarks);
    const maxM = Number(subMaxMarks);
    const customGP = Number(subCustomGP);
    const maxScale = gradeScale === '10' ? 10 : 4;

    if (!subCode.trim() || !subName.trim()) {
      setSubError('Subject code and name are required.');
      return;
    }
    if (!Number.isFinite(credits) || credits <= 0 || credits > 20) {
      setSubError('Credits must be between 0.5 and 20.');
      return;
    }
    if (!Number.isFinite(maxM) || maxM <= 0 || !Number.isFinite(marks) || marks < 0 || marks > maxM) {
      setSubError('Marks must be between 0 and max marks.');
      return;
    }
    if (useCustomGP && (!Number.isFinite(customGP) || customGP < 0 || customGP > maxScale)) {
      setSubError(`Custom grade point must be between 0 and ${maxScale}.`);
      return;
    }

    const derived = deriveGrade(marks, maxM, gradeScale);
    const payload: Subject = {
      id: editingSubject ? editingSubject.id : createId('sub'),
      code: subCode.trim().toUpperCase(),
      name: subName.trim(),
      credits,
      instructor: subInstructor.trim(),
      semester: editingSubject?.semester || semesterLabel || 'Current Semester',
      marksObtained: marks,
      maxMarks: maxM,
      grade: derived.grade,
      gradePoint: useCustomGP ? customGP : derived.gradePoint,
      customGradePoint: useCustomGP,
    };

    if (editingSubject) {
      onUpdateSubject(payload);
      onNotify('success', 'Subject updated and SGPA recalculated.');
    } else {
      onAddSubject(payload);
      onNotify('success', 'Subject added to your academic hub.');
    }
    setSubjectModal(false);
  };

  const openNewAssignment = () => {
    setEditingAssign(null);
    setAsgTitle('');
    setAsgSubjectId(subjects[0]?.id ?? '');
    setAsgDueDate(getTodayISO());
    setAsgPriority('Medium');
    setAsgNotes('');
    setAsgError('');
    setAssignModal(true);
  };

  const openEditAssignment = (a: Assignment) => {
    setEditingAssign(a);
    setAsgTitle(a.title);
    setAsgSubjectId(a.subjectId);
    setAsgDueDate(a.dueDate);
    setAsgPriority(a.priority);
    setAsgNotes(a.notes);
    setAsgError('');
    setAssignModal(true);
  };

  const handleAssignmentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!asgTitle.trim()) {
      setAsgError('Assignment title is required.');
      return;
    }
    if (!asgDueDate) {
      setAsgError('Due date is required.');
      return;
    }
    const payload: Assignment = {
      id: editingAssign ? editingAssign.id : createId('asg'),
      subjectId: asgSubjectId,
      title: asgTitle.trim(),
      dueDate: asgDueDate,
      priority: asgPriority,
      status: editingAssign ? editingAssign.status : 'Pending',
      notes: asgNotes.trim(),
    };
    if (editingAssign) {
      onUpdateAssignment(payload);
      onNotify('success', 'Assignment updated.');
    } else {
      onAddAssignment(payload);
      onNotify('success', 'Assignment added.');
    }
    setAssignModal(false);
  };

  const openNewExam = () => {
    setEditingExam(null);
    setExmTitle('');
    setExmSubjectId(subjects[0]?.id ?? '');
    setExmDate(getTodayISO());
    setExmTime('09:30');
    setExmRoom('');
    setExmSyllabus('');
    setExmError('');
    setExamModal(true);
  };

  const openEditExam = (ex: Exam) => {
    setEditingExam(ex);
    setExmTitle(ex.title);
    setExmSubjectId(ex.subjectId);
    setExmDate(ex.date);
    setExmTime(ex.time);
    setExmRoom(ex.room);
    setExmSyllabus(ex.syllabus);
    setExmError('');
    setExamModal(true);
  };

  const handleExamSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!exmTitle.trim() || !exmDate) {
      setExmError('Exam title and date are required.');
      return;
    }
    const payload: Exam = {
      id: editingExam ? editingExam.id : createId('exm'),
      subjectId: exmSubjectId,
      title: exmTitle.trim(),
      date: exmDate,
      time: exmTime,
      room: exmRoom.trim(),
      syllabus: exmSyllabus.trim(),
    };
    if (editingExam) {
      onUpdateExam(payload);
      onNotify('success', 'Exam updated.');
    } else {
      onAddExam(payload);
      onNotify('success', 'Exam scheduled.');
    }
    setExamModal(false);
  };

  const isLight = themeMode === 'light';
  const accentHex =
    accent === 'indigo'
      ? '#6366F1'
      : accent === 'emerald'
        ? '#10B981'
        : accent === 'rose'
          ? '#EC4899'
          : '#A855F7';

  const marksChartConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const tickColor = isLight ? '#4E4761' : '#9B94B0';
    const gridColor = isLight ? 'rgba(20, 17, 29, 0.08)' : 'rgba(196, 181, 253, 0.09)';
    return {
      type: 'bar',
      data: {
        labels: subjects.map((s) => s.code),
        datasets: [
          {
            label: 'Percentage (%)',
            data: subjects.map((s) =>
              s.maxMarks > 0 ? Math.round((s.marksObtained / s.maxMarks) * 100) : 0
            ),
            backgroundColor: accentHex,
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
              label: (ctx) => `${ctx.parsed.y ?? 0}%`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { family: 'JetBrains Mono, monospace', size: 11 } },
          },
          y: {
            beginAtZero: true,
            max: 100,
            grid: { color: gridColor },
            ticks: {
              color: tickColor,
              callback: (v) => `${v}%`,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
        },
      },
    };
  }, [subjects, isLight, accentHex]);

  const handleExportCSV = () => {
    if (subjects.length === 0) {
      onNotify('info', 'No subjects to export.');
      return;
    }
    exportToCSV(
      'academic-subjects.csv',
      ['Code', 'Subject', 'Credits', 'Instructor', 'Marks Obtained', 'Max Marks', 'Grade', 'Grade Point'],
      subjects.map((s) => {
        const derived = deriveGrade(s.marksObtained, s.maxMarks, gradeScale);
        return [
          s.code,
          s.name,
          s.credits,
          s.instructor,
          s.marksObtained,
          s.maxMarks,
          derived.grade,
          s.customGradePoint ? s.gradePoint : derived.gradePoint,
        ];
      })
    );
    onNotify('success', 'Exported subject grades to CSV.');
  };

  return (
    <div className="space-y-6 animate-view-in">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Current SGPA</span>
            <span className="font-mono-num">{gradeScale}-pt scale</span>
          </div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--accent-secondary)]">
            {stats.sgpa.toFixed(2)}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Weighted across {stats.totalCredits} total credits
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Average Score</div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
            {stats.averagePercent.toFixed(1)}%
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            {subjects.length} enrolled subjects
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Assignment Completion</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
              {completedAssignments}/{assignments.length}
            </span>
            <span className="font-mono-num text-xs text-[var(--accent-secondary)]">
              {assignProgress}%
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--bg-input)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${assignProgress}%`, backgroundColor: accentHex }}
            />
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[var(--text-muted)]">Next Exam</div>
          <div className="mt-2 font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
            {upcomingExams.length > 0 ? formatRelativeDay(upcomingExams[0].date) : 'None'}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] truncate">
            {upcomingExams.length > 0
              ? upcomingExams[0].title
              : 'No upcoming exams scheduled'}
          </p>
        </div>
      </section>

      {/* Navigation Tabs & Scale Toggle */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          {(
            [
              { id: 'subjects', label: `Subjects & SGPA (${subjects.length})` },
              { id: 'assignments', label: `Assignments (${assignments.length})` },
              { id: 'exams', label: `Exams (${exams.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            {(['10', '4'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => {
                  onChangeGradeScale(sc);
                  onNotify('info', `SGPA scale switched to ${sc}-point.`);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  gradeScale === sc
                    ? 'bg-[var(--bg-surface-hover)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sc}.0 Scale
              </button>
            ))}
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
      </section>

      {/* Tab Content */}
      {tab === 'subjects' && (
        <>
          {subjects.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="No subjects added yet"
              description="Add your semester subjects with credits and marks to calculate your live weighted SGPA."
              actionLabel="Add First Subject"
              onAction={openNewSubject}
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="surface-card overflow-hidden xl:col-span-8">
                <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      Subjects &amp; Grade Points
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      SGPA = &Sigma;(Credits &times; Grade Point) / &Sigma;Credits
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openNewSubject}
                    className="btn-accent inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Subject
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                        <th className="text-left font-medium px-5 py-3">Subject</th>
                        <th className="text-right font-medium px-3 py-3">Credits</th>
                        <th className="text-right font-medium px-3 py-3">Marks</th>
                        <th className="text-right font-medium px-3 py-3">Grade</th>
                        <th className="text-right font-medium px-3 py-3">GP</th>
                        <th className="text-right font-medium px-5 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {subjects.map((s) => {
                        const derived = deriveGrade(s.marksObtained, s.maxMarks, gradeScale);
                        const gp = s.customGradePoint ? s.gradePoint : derived.gradePoint;
                        return (
                          <tr
                            key={s.id}
                            className="hover:bg-[var(--bg-surface-hover)]/60 transition-colors"
                          >
                            <td className="px-5 py-3">
                              <div className="font-medium text-[var(--text-primary)]">
                                {s.name}
                              </div>
                              <div className="text-xs text-[var(--text-muted)] mt-0.5">
                                <span className="font-mono-num">{s.code}</span>
                                {s.instructor ? ` · ${s.instructor}` : ''}
                              </div>
                            </td>
                            <td className="text-right px-3 py-3 font-mono-num text-xs text-[var(--text-secondary)]">
                              {s.credits}
                            </td>
                            <td className="text-right px-3 py-3 font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                              {s.marksObtained}/{s.maxMarks}
                            </td>
                            <td className="text-right px-3 py-3 font-mono-num text-xs font-semibold text-[var(--text-primary)]">
                              {derived.grade}
                            </td>
                            <td className="text-right px-3 py-3 font-mono-num text-xs font-semibold text-[var(--accent-secondary)]">
                              {gp.toFixed(1)}
                              {s.customGradePoint ? '*' : ''}
                            </td>
                            <td className="text-right px-5 py-3 whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditSubject(s)}
                                  aria-label={`Edit ${s.name}`}
                                  className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteConfirm({
                                      kind: 'subject',
                                      id: s.id,
                                      label: s.name,
                                    })
                                  }
                                  aria-label={`Delete ${s.name}`}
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
                <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>* denotes custom grade point override</span>
                  <span className="font-mono-num text-[var(--text-primary)]">
                    Total Credits: {stats.totalCredits} · SGPA: {stats.sgpa.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="surface-card p-5 xl:col-span-4">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Subject Performance
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 mb-4">
                  Percentage scored across subjects
                </p>
                <ChartCanvas
                  config={marksChartConfig}
                  className="h-64 w-full"
                  ariaLabel="Subject marks percentage bar chart"
                />
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'assignments' && (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Assignments</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Track coursework deadlines and completion
              </p>
            </div>
            <button
              type="button"
              onClick={openNewAssignment}
              className="btn-accent inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Assignment
            </button>
          </div>

          {assignments.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--text-muted)]">
              No assignments logged yet. Click &ldquo;Add Assignment&rdquo; to track upcoming submissions.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {[...assignments]
                .sort((a, b) => {
                  if (a.status !== b.status) return a.status === 'Pending' ? -1 : 1;
                  return a.dueDate.localeCompare(b.dueDate);
                })
                .map((asg) => {
                  const sub = subjects.find((s) => s.id === asg.subjectId);
                  const done = asg.status === 'Completed';
                  const days = getDaysRemaining(asg.dueDate);
                  return (
                    <li
                      key={asg.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--bg-surface-hover)]/60 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateAssignment({
                              ...asg,
                              status: done ? 'Pending' : 'Completed',
                            });
                            onNotify(
                              'success',
                              done ? 'Marked assignment pending.' : 'Assignment completed!'
                            );
                          }}
                          aria-label={`Toggle ${asg.title}`}
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            done
                              ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                              : 'border-[var(--border-strong)] hover:border-[var(--accent)]'
                          }`}
                        >
                          {done && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium ${
                              done
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {asg.title}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5">
                            {sub ? `${sub.code} · ${sub.name}` : 'General'} · {asg.priority} priority
                            {asg.notes ? ` · ${asg.notes}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-xs font-mono-num whitespace-nowrap ${
                            done
                              ? 'text-emerald-400'
                              : days < 0
                                ? 'text-rose-400'
                                : days <= 2
                                  ? 'text-amber-400'
                                  : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {done ? 'Submitted' : formatRelativeDay(asg.dueDate)}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditAssignment(asg)}
                          aria-label={`Edit ${asg.title}`}
                          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              kind: 'assignment',
                              id: asg.id,
                              label: asg.title,
                            })
                          }
                          aria-label={`Delete ${asg.title}`}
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
      )}

      {tab === 'exams' && (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Exam Schedule</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Upcoming tests, viva dates, rooms, and syllabus scope
              </p>
            </div>
            <button
              type="button"
              onClick={openNewExam}
              className="btn-accent inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Exam
            </button>
          </div>

          {exams.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--text-muted)]">
              No exams scheduled yet. Add your exam dates to track countdowns.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {[...exams]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((ex) => {
                  const sub = subjects.find((s) => s.id === ex.subjectId);
                  const days = getDaysRemaining(ex.date);
                  return (
                    <li
                      key={ex.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-surface-hover)]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--text-primary)]">
                          {ex.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] mt-1">
                          {sub ? `${sub.code} · ${sub.name}` : 'General'} ·{' '}
                          <span className="font-mono-num">
                            {formatShortDate(ex.date)} {ex.time ? `at ${ex.time}` : ''}
                          </span>
                          {ex.room ? ` · ${ex.room}` : ''}
                        </div>
                        {ex.syllabus && (
                          <p className="text-xs text-[var(--text-secondary)] mt-1">
                            Syllabus: {ex.syllabus}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-xs font-mono-num whitespace-nowrap ${
                            days < 0
                              ? 'text-[var(--text-muted)]'
                              : days <= 5
                                ? 'text-amber-400'
                                : 'text-[var(--accent-secondary)]'
                          }`}
                        >
                          {days < 0 ? 'Completed' : formatRelativeDay(ex.date)}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditExam(ex)}
                          aria-label={`Edit ${ex.title}`}
                          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              kind: 'exam',
                              id: ex.id,
                              label: ex.title,
                            })
                          }
                          aria-label={`Delete ${ex.title}`}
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
      )}

      {/* Subject Modal */}
      <Modal
        open={subjectModal}
        onClose={() => setSubjectModal(false)}
        title={editingSubject ? 'Edit Subject' : 'Add Subject'}
        subtitle={`Grades auto-calculate using the ${gradeScale}.0 scale unless overridden.`}
      >
        <form onSubmit={handleSubjectSubmit} className="space-y-4">
          {subError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {subError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Subject Code
              </label>
              <input
                type="text"
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="Subject code"
                className="field-input font-mono-num uppercase"
                maxLength={16}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Subject Name
              </label>
              <input
                type="text"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g., Database Management Systems"
                className="field-input"
                maxLength={90}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Credits
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="20"
                value={subCredits}
                onChange={(e) => setSubCredits(e.target.value)}
                className="field-input font-mono-num"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Instructor (optional)
              </label>
              <input
                type="text"
                value={subInstructor}
                onChange={(e) => setSubInstructor(e.target.value)}
                placeholder="Instructor name"
                className="field-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Marks Obtained
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={subMarks}
                onChange={(e) => setSubMarks(e.target.value)}
                className="field-input font-mono-num"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Max Marks
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={subMaxMarks}
                onChange={(e) => setSubMaxMarks(e.target.value)}
                className="field-input font-mono-num"
                required
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] space-y-2.5">
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={useCustomGP}
                onChange={(e) => setUseCustomGP(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Override auto-calculated grade point for SGPA
            </label>
            {useCustomGP && (
              <input
                type="number"
                step="0.1"
                min="0"
                max={gradeScale === '10' ? 10 : 4}
                value={subCustomGP}
                onChange={(e) => setSubCustomGP(e.target.value)}
                className="field-input font-mono-num"
                aria-label="Custom grade point"
              />
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSubjectModal(false)}
              className="btn-ghost px-4 py-2 text-sm font-medium rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="btn-accent px-4 py-2 text-sm font-medium rounded-lg">
              {editingSubject ? 'Save Changes' : 'Add Subject'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assignment Modal */}
      <Modal
        open={assignModal}
        onClose={() => setAssignModal(false)}
        title={editingAssign ? 'Edit Assignment' : 'New Assignment'}
      >
        <form onSubmit={handleAssignmentSubmit} className="space-y-4">
          {asgError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {asgError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={asgTitle}
              onChange={(e) => setAsgTitle(e.target.value)}
              placeholder="e.g., BCNF Normalization Case Study"
              className="field-input"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Subject
              </label>
              <select
                value={asgSubjectId}
                onChange={(e) => setAsgSubjectId(e.target.value)}
                className="field-input"
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Due Date
              </label>
              <input
                type="date"
                value={asgDueDate}
                onChange={(e) => setAsgDueDate(e.target.value)}
                className="field-input font-mono-num"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Priority
            </label>
            <select
              value={asgPriority}
              onChange={(e) => setAsgPriority(e.target.value as PriorityLevel)}
              className="field-input"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={asgNotes}
              onChange={(e) => setAsgNotes(e.target.value)}
              className="field-input resize-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAssignModal(false)}
              className="btn-ghost px-4 py-2 text-sm font-medium rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="btn-accent px-4 py-2 text-sm font-medium rounded-lg">
              {editingAssign ? 'Save Changes' : 'Add Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Exam Modal */}
      <Modal
        open={examModal}
        onClose={() => setExamModal(false)}
        title={editingExam ? 'Edit Exam' : 'Schedule Exam'}
      >
        <form onSubmit={handleExamSubmit} className="space-y-4">
          {exmError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {exmError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Exam Title
            </label>
            <input
              type="text"
              value={exmTitle}
              onChange={(e) => setExmTitle(e.target.value)}
              placeholder="e.g., Mid-Term Theory Exam"
              className="field-input"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Subject
              </label>
              <select
                value={exmSubjectId}
                onChange={(e) => setExmSubjectId(e.target.value)}
                className="field-input"
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Room / Hall (optional)
              </label>
              <input
                type="text"
                value={exmRoom}
                onChange={(e) => setExmRoom(e.target.value)}
                placeholder="e.g., Block B · 204"
                className="field-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Exam Date
              </label>
              <input
                type="date"
                value={exmDate}
                onChange={(e) => setExmDate(e.target.value)}
                className="field-input font-mono-num"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Start Time
              </label>
              <input
                type="time"
                value={exmTime}
                onChange={(e) => setExmTime(e.target.value)}
                className="field-input font-mono-num"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Syllabus Scope (optional)
            </label>
            <textarea
              rows={2}
              value={exmSyllabus}
              onChange={(e) => setExmSyllabus(e.target.value)}
              placeholder="Chapters or topics covered"
              className="field-input resize-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setExamModal(false)}
              className="btn-ghost px-4 py-2 text-sm font-medium rounded-lg"
            >
              Cancel
            </button>
            <button type="submit" className="btn-accent px-4 py-2 text-sm font-medium rounded-lg">
              {editingExam ? 'Save Changes' : 'Schedule Exam'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => {
          if (!deleteConfirm) return;
          if (deleteConfirm.kind === 'subject') onDeleteSubject(deleteConfirm.id);
          if (deleteConfirm.kind === 'assignment') onDeleteAssignment(deleteConfirm.id);
          if (deleteConfirm.kind === 'exam') onDeleteExam(deleteConfirm.id);
          onNotify('info', `Deleted "${deleteConfirm.label}".`);
        }}
        title={`Delete ${deleteConfirm?.kind ?? 'item'}?`}
        description={`Remove "${deleteConfirm?.label ?? ''}" permanently from your academic records?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
