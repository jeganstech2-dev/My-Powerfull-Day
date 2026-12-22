import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  NotebookPen,
  Pin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { NoteItem } from '../../types/dashboard';
import { createId, NOTE_CATEGORIES } from '../../utils/storage';
import { ConfirmModal } from '../ui/ConfirmModal';
import { EmptyState } from '../ui/EmptyState';

interface NotesModuleProps {
  notes: NoteItem[];
  openCreateSignal: number;
  onAddNote: (note: NoteItem) => void;
  onUpdateNote: (note: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function NotesModule({
  notes,
  openCreateSignal,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onNotify,
}: NotesModuleProps) {
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [customCategoryDraft, setCustomCategoryDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<NoteItem | null>(null);
  const [lastSavedText, setLastSavedText] = useState<string>('Auto-saved');

  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const allCategories = useMemo(() => {
    const set = new Set<string>(NOTE_CATEGORIES);
    for (const n of notes) {
      if (n.category.trim()) set.add(n.category.trim());
    }
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((n) => (categoryFilter === 'All' ? true : n.category === categoryFilter))
      .filter((n) =>
        q
          ? n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            n.category.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, searchQuery, categoryFilter]);

  useEffect(() => {
    if (selectedId && !notes.some((n) => n.id === selectedId)) {
      setSelectedId(notes[0]?.id ?? null);
    } else if (!selectedId && notes.length > 0) {
      setSelectedId(notes[0].id);
    }
  }, [notes, selectedId]);

  const handleCreateNote = () => {
    const now = new Date().toISOString();
    const newNote: NoteItem = {
      id: createId('note'),
      title: '',
      content: '',
      category: categoryFilter !== 'All' ? categoryFilter : 'Personal',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    onAddNote(newNote);
    setSelectedId(newNote.id);
    setLastSavedText('Saved just now');
    window.setTimeout(() => titleInputRef.current?.focus(), 40);
  };

  useEffect(() => {
    if (openCreateSignal > 0) {
      handleCreateNote();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateSignal]);

  const activeNote = notes.find((n) => n.id === selectedId) ?? null;

  const updateActiveField = (patch: Partial<NoteItem>) => {
    if (!activeNote) return;
    const now = new Date().toISOString();
    onUpdateNote({
      ...activeNote,
      ...patch,
      updatedAt: now,
    });
    const t = new Date(now).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setLastSavedText(`Saved at ${t}`);
  };

  const handleCopy = async () => {
    if (!activeNote) return;
    const text = `${activeNote.title ? activeNote.title + '\n\n' : ''}${activeNote.content}`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', 'Note copied to clipboard.');
    } catch {
      onNotify('error', 'Could not copy automatically. Select and copy manually.');
    }
  };

  const wordCount = activeNote?.content.trim()
    ? activeNote.content.trim().split(/\s+/).length
    : 0;

  if (notes.length === 0) {
    return (
      <div className="animate-view-in">
        <EmptyState
          icon={NotebookPen}
          title="No notes yet"
          description="Capture study cheat sheets, journal reflections, or quick ideas. Every edit saves automatically to your browser."
          actionLabel="Create First Note"
          onAction={handleCreateNote}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[calc(100vh-128px)] animate-view-in">
      {/* Notes List Pane */}
      <aside className="surface-card lg:col-span-4 flex flex-col overflow-hidden max-h-[75vh] lg:max-h-[calc(100vh-128px)]">
        <div className="p-4 border-b border-[var(--border-subtle)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              All Notes ({filteredNotes.length})
            </h2>
            <button
              type="button"
              onClick={handleCreateNote}
              className="btn-accent inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes..."
              className="field-input pl-8 py-1.5 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {['All', ...allCategories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {filteredNotes.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
              No notes match your search or category filter.
            </div>
          ) : (
            filteredNotes.map((n) => {
              const active = n.id === selectedId;
              const dateStr = new Date(n.updatedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              });
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(n.id);
                    setLastSavedText('Auto-saved');
                  }}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)]/60'
                      : 'hover:bg-[var(--bg-surface-hover)]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {n.title.trim() || 'Untitled note'}
                    </span>
                    {n.pinned && (
                      <Pin className="w-3 h-3 text-[var(--accent-secondary)] shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] truncate mt-1">
                    {n.content.trim() || 'Empty note...'}
                  </p>
                  <div className="text-[11px] text-[var(--text-muted)] mt-1.5 font-mono-num">
                    {n.category} · {dateStr}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Auto-Saving Editor Pane */}
      <section className="surface-card lg:col-span-8 flex flex-col overflow-hidden">
        {!activeNote ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <p className="text-sm text-[var(--text-muted)]">
              Select a note on the left or create a new one.
            </p>
          </div>
        ) : (
          <>
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeNote.category}
                  onChange={(e) => updateActiveField({ category: e.target.value })}
                  aria-label="Note category"
                  className="field-input w-auto py-1.5 text-xs"
                >
                  {allCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={customCategoryDraft}
                    onChange={(e) => setCustomCategoryDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const next = customCategoryDraft.trim();
                        if (next) {
                          updateActiveField({ category: next });
                          setCustomCategoryDraft('');
                          onNotify('success', `Category "${next}" applied.`);
                        }
                      }
                    }}
                    placeholder="Custom category..."
                    aria-label="Add custom category"
                    className="field-input w-32 py-1 text-xs"
                  />
                  {customCategoryDraft.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = customCategoryDraft.trim();
                        updateActiveField({ category: next });
                        setCustomCategoryDraft('');
                        onNotify('success', `Category "${next}" applied.`);
                      }}
                      className="btn-ghost px-2 py-1 text-xs rounded-md"
                    >
                      Set
                    </button>
                  )}
                </div>
                <span className="text-xs text-[var(--text-muted)] font-mono-num">
                  {lastSavedText}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateActiveField({ pinned: !activeNote.pinned })}
                  title={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    activeNote.pinned
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent-secondary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{activeNote.pinned ? 'Pinned' : 'Pin'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="btn-ghost p-1.5 rounded-lg"
                  aria-label="Copy note text"
                  title="Copy note"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(activeNote)}
                  className="btn-ghost p-1.5 rounded-lg hover:text-rose-400"
                  aria-label="Delete note"
                  title="Delete note"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 flex flex-col p-5 gap-3 min-h-[380px]">
              <input
                ref={titleInputRef}
                type="text"
                value={activeNote.title}
                onChange={(e) => updateActiveField({ title: e.target.value })}
                placeholder="Note title..."
                aria-label="Note title"
                className="bg-transparent border-0 text-xl font-display font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none w-full"
              />
              <textarea
                value={activeNote.content}
                onChange={(e) => updateActiveField({ content: e.target.value })}
                placeholder="Start writing your thoughts, study notes, or meeting takeaways..."
                aria-label="Note content"
                className="flex-1 bg-transparent border-0 text-sm text-[var(--text-secondary)] leading-relaxed placeholder:text-[var(--text-muted)] focus:outline-none resize-none w-full min-h-[300px]"
              />
            </div>

            <div className="px-5 py-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)] font-mono-num">
              <span>
                {wordCount} {wordCount === 1 ? 'word' : 'words'} · {activeNote.content.length} chars
              </span>
              <span>
                Updated{' '}
                {new Date(activeNote.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>
          </>
        )}
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteNote(deleteTarget.id);
            onNotify('info', `Deleted "${deleteTarget.title || 'Untitled note'}".`);
          }
        }}
        title="Delete note?"
        description={`This will permanently remove "${deleteTarget?.title || 'Untitled note'}" from your saved notes.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
