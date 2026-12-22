import {
  Activity,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  NotebookPen,
  Settings,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import type { NavSection, UserProfile } from '../../types/dashboard';

export interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'daily', label: 'Daily Tracker', icon: Activity },
  { id: 'finance', label: 'Finances', icon: Wallet },
  { id: 'student', label: 'Student Hub', icon: GraduationCap },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  profile: UserProfile;
  pendingTasksCount: number;
}

export function Sidebar({
  activeSection,
  onSelect,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  profile,
  pendingTasksCount,
}: SidebarProps) {
  const handleSelect = (section: NavSection) => {
    onSelect(section);
    onCloseMobile();
  };

  const initials = (profile.name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const renderSidebarBody = (isMobile: boolean) => {
    const compact = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full">
        {/* Brand */}
        <div
          className={`flex items-center h-16 border-b border-[var(--border-subtle)] shrink-0 ${
            compact ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className={`flex items-center gap-2.5 text-left min-w-0 ${
              compact ? 'justify-center' : ''
            }`}
            title="My Personal Dashboard"
          >
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{
                background:
                  'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)',
              }}
              aria-hidden="true"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <rect x="2" y="2" width="5" height="5" rx="1.2" fill="white" />
                <rect x="9" y="2" width="5" height="7" rx="1.2" fill="white" fillOpacity="0.72" />
                <rect x="2" y="9" width="5" height="5" rx="1.2" fill="white" fillOpacity="0.72" />
                <rect x="9" y="11" width="5" height="3" rx="1.2" fill="white" />
              </svg>
            </span>
            {!compact && (
              <span className="font-display text-[15px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
                My Dashboard
              </span>
            )}
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          className={`flex-1 overflow-y-auto py-4 ${compact ? 'px-2' : 'px-3'}`}
          aria-label="Main navigation"
        >
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    title={compact ? item.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap min-h-[40px] ${
                      compact ? 'justify-center px-2' : 'px-3'
                    } ${
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        isActive ? 'text-[var(--accent)]' : ''
                      }`}
                    />
                    {!compact && (
                      <span className="flex-1 text-left truncate">{item.label}</span>
                    )}
                    {!compact && item.id === 'tasks' && pendingTasksCount > 0 && (
                      <span className="font-mono-num text-xs text-[var(--text-muted)]">
                        {pendingTasksCount}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="my-4 border-t border-[var(--border-subtle)]" />

          <button
            type="button"
            onClick={() => handleSelect('settings')}
            title={compact ? 'Settings' : undefined}
            aria-current={activeSection === 'settings' ? 'page' : undefined}
            className={`w-full flex items-center gap-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap min-h-[40px] ${
              compact ? 'justify-center px-2' : 'px-3'
            } ${
              activeSection === 'settings'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-secondary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            <Settings
              className={`w-[18px] h-[18px] shrink-0 ${
                activeSection === 'settings' ? 'text-[var(--accent)]' : ''
              }`}
            />
            {!compact && <span className="flex-1 text-left">Settings</span>}
          </button>
        </nav>

        {/* Footer: Profile & Desktop Collapse */}
        <div
          className={`border-t border-[var(--border-subtle)] p-3 shrink-0 flex flex-col gap-2 ${
            compact ? 'items-center' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('settings')}
            title={compact ? profile.name || 'Profile settings' : 'Edit profile'}
            className={`flex items-center gap-3 rounded-lg p-1.5 hover:bg-[var(--bg-surface-hover)] transition-colors w-full text-left ${
              compact ? 'justify-center' : ''
            }`}
          >
            <span className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-secondary)] text-xs font-semibold flex items-center justify-center shrink-0">
              {profile.name.trim() ? initials : 'MP'}
            </span>
            {!compact && (
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-[var(--text-primary)] truncate">
                  {profile.name.trim() || 'My Profile'}
                </span>
                <span className="block text-xs text-[var(--text-muted)] truncate">
                  {profile.role.trim() || 'Local workspace'}
                </span>
              </span>
            )}
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`hidden lg:flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors ${
                compact ? 'justify-center w-9' : 'w-full justify-between'
              }`}
            >
              {!compact && <span>Collapse menu</span>}
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 h-screen sticky top-0 border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[264px] max-w-[82vw] h-full bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] shadow-2xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
