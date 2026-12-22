import { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Plus, Search, X } from 'lucide-react';
import type { DashboardData, NavSection } from '../../types/dashboard';
import { formatCurrency, formatShortDate } from '../../utils/storage';

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'My Personal Dashboard',
  daily: 'Daily Life Tracker',
  finance: 'Personal Finance Manager',
  student: 'Student Management Hub',
  goals: 'Goals Manager',
  notes: 'Personal Notes',
  tasks: 'Task & Time Manager',
  settings: 'Settings',
};

const QUICK_ACTION_LABELS: Record<NavSection, string | null> = {
  overview: 'Add Task',
  daily: 'New Activity',
  finance: 'Log Entry',
  student: 'Add Subject',
  goals: 'New Goal',
  notes: 'New Note',
  tasks: 'Add Task',
  settings: null,
};

interface TopBarProps {
  activeSection: NavSection;
  data: DashboardData;
  onOpenMobileMenu: () => void;
  onNavigate: (section: NavSection) => void;
  onPrimaryAction: (section: NavSection) => void;
}

interface SearchResult {
  id: string;
  section: NavSection;
  group: string;
  title: string;
  meta: string;
}

export function TopBar({
  activeSection,
  data,
  onOpenMobileMenu,
  onNavigate,
  onPrimaryAction,
}: TopBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const items: SearchResult[] = [];

    for (const t of data.tasks) {
      if (
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      ) {
        items.push({
          id: t.id,
          section: 'tasks',
          group: 'Tasks',
          title: t.title,
          meta: `${t.priority} · ${t.completed ? 'Completed' : formatShortDate(t.dueDate)}`,
        });
      }
    }

    for (const n of data.notes) {
      if (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
      ) {
        items.push({
          id: n.id,
          section: 'notes',
          group: 'Notes',
          title: n.title || 'Untitled note',
          meta: n.category,
        });
      }
    }

    for (const tx of data.transactions) {
      if (
        tx.title.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q)
      ) {
        items.push({
          id: tx.id,
          section: 'finance',
          group: 'Finance',
          title: tx.title,
          meta: `${tx.type === 'income' ? '+' : '-'}${formatCurrency(tx.amount, data.profile.currency)} · ${tx.category}`,
        });
      }
    }

    for (const s of data.subjects) {
      if (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q)
      ) {
        items.push({
          id: s.id,
          section: 'student',
          group: 'Subjects',
          title: `${s.code} — ${s.name}`,
          meta: `${s.credits} credits · ${s.marksObtained}/${s.maxMarks}`,
        });
      }
    }

    for (const g of data.goals) {
      if (g.title.toLowerCase().includes(q) || g.type.toLowerCase().includes(q)) {
        items.push({
          id: g.id,
          section: 'goals',
          group: 'Goals',
          title: g.title,
          meta: `${g.progress}% complete · ${g.type}`,
        });
      }
    }

    for (const a of data.activities) {
      if (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      ) {
        items.push({
          id: a.id,
          section: 'daily',
          group: 'Daily',
          title: a.title,
          meta: `${a.type} · ${a.timeSlot || 'Anytime'}`,
        });
      }
    }

    return items.slice(0, 8);
  }, [query, data]);

  const primaryLabel = QUICK_ACTION_LABELS[activeSection];

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 shrink-0">
      {/* Left: Mobile toggle + Page title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="font-display text-base sm:text-lg font-semibold tracking-tight text-[var(--text-primary)] truncate">
          {SECTION_TITLES[activeSection]}
        </h1>
      </div>

      {/* Middle: Global search */}
      <div ref={containerRef} className="relative hidden md:block flex-1 max-w-sm">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search tasks, notes, subjects, expenses..."
          aria-label="Search dashboard"
          className="field-input pl-9 pr-8 py-2 text-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOpen(false);
            }}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {open && query.trim() && (
          <div className="surface-card absolute left-0 right-0 top-[calc(100%+8px)] shadow-2xl border-[var(--border-strong)] overflow-hidden z-50">
            {results.length === 0 ? (
              <div className="px-4 py-5 text-sm text-[var(--text-muted)] text-center">
                No matches found for &ldquo;{query.trim()}&rdquo;
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] max-h-80 overflow-y-auto">
                {results.map((item) => (
                  <li key={`${item.section}-${item.id}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(item.section);
                        setOpen(false);
                        setQuery('');
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[var(--bg-surface-hover)] transition-colors flex items-center justify-between gap-3"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-[var(--text-primary)] truncate">
                          {item.title}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)] truncate mt-0.5">
                          {item.group} · {item.meta}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Right: Single primary action */}
      <div className="shrink-0">
        {primaryLabel && (
          <button
            type="button"
            onClick={() => onPrimaryAction(activeSection)}
            className="btn-accent inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{primaryLabel}</span>
          </button>
        )}
      </div>
    </header>
  );
}
