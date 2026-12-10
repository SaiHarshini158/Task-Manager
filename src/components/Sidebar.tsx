import { useState } from 'react';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Flame,
  Inbox,
  Plus,
  Trash2,
  CheckSquare,
  X,
} from 'lucide-react';
import type { Project, SmartFilter } from '../types';

const PROJECT_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#3b82f6',
  '#8b5cf6',
  '#ef4444',
  '#14b8a6',
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  activeFilter: SmartFilter | null;
  activeProjectId: string | null;
  onSelectFilter: (filter: SmartFilter) => void;
  onSelectProject: (projectId: string) => void;
  projects: Project[];
  counts: Record<SmartFilter, number>;
  onCreateProject: (name: string, color: string) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
}

const SMART_ITEMS: Array<{ id: SmartFilter; label: string; icon: typeof Inbox }> = [
  { id: 'all', label: 'All Tasks', icon: Inbox },
  { id: 'today', label: 'Today', icon: Calendar },
  { id: 'upcoming', label: 'Upcoming (7d)', icon: CalendarClock },
  { id: 'high_priority', label: 'High Priority', icon: Flame },
  { id: 'completed', label: 'Completed', icon: CheckCircle2 },
];

export function Sidebar({
  open,
  onClose,
  activeFilter,
  activeProjectId,
  onSelectFilter,
  onSelectProject,
  projects,
  counts,
  onCreateProject,
  onDeleteProject,
}: SidebarProps) {
  const [addingProject, setAddingProject] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectColor, setProjectColor] = useState(PROJECT_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmitProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projectName.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreateProject(projectName.trim(), projectColor);
      setProjectName('');
      setAddingProject(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className={`sidebar-overlay ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Navigation">
        <div className="brand">
          <div className="brand-left">
            <div className="brand-logo">
              <CheckSquare size={17} strokeWidth={2.5} />
            </div>
            <span className="brand-title">TaskFlow</span>
          </div>
          {open && (
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={onClose}
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-header">
            <span>Views</span>
          </div>
          {SMART_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeFilter === id && activeProjectId === null;
            return (
              <button
                key={id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  onSelectFilter(id);
                  onClose();
                }}
              >
                <span className="nav-item-left">
                  <Icon size={16} />
                  <span className="nav-item-label">{label}</span>
                </span>
                <span className="count-pill">{counts[id]}</span>
              </button>
            );
          })}
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-header">
            <span>Projects</span>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 24, height: 24 }}
              onClick={() => setAddingProject((v) => !v)}
              aria-label="New project"
              title="New project"
            >
              <Plus size={14} />
            </button>
          </div>

          {projects.map((proj) => {
            const isActive = activeProjectId === proj.id;
            return (
              <div
                key={proj.id}
                role="button"
                tabIndex={0}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  onSelectProject(proj.id);
                  onClose();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectProject(proj.id);
                    onClose();
                  }
                }}
              >
                <span className="nav-item-left">
                  <span className="project-dot" style={{ background: proj.color }} />
                  <span className="nav-item-label">{proj.name}</span>
                </span>
                <span className="nav-item-right">
                  <button
                    type="button"
                    className="project-delete-btn"
                    title={`Delete ${proj.name}`}
                    aria-label={`Delete project ${proj.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteProject(proj.id);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                  <span className="count-pill">{proj.activeCount}</span>
                </span>
              </div>
            );
          })}

          {addingProject && (
            <form className="new-project-form" onSubmit={handleSubmitProject}>
              <input
                className="text-input"
                type="text"
                placeholder="Project name..."
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                autoFocus
              />
              <div className="color-swatches">
                {PROJECT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch ${projectColor === c ? 'selected' : ''}`}
                    style={{ background: c }}
                    onClick={() => setProjectColor(c)}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setAddingProject(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                  Add
                </button>
              </div>
            </form>
          )}
        </div>
      </aside>
    </>
  );
}
