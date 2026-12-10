import { useState, type RefObject } from 'react';
import { Plus } from 'lucide-react';
import type { Project, TaskInput, TaskPriority, TaskStatus } from '../types';
import { getLocalDateISO } from '../utils/date';

interface QuickAddBarProps {
  inputRef: RefObject<HTMLInputElement | null>;
  projects: Project[];
  defaultProjectId: string | null;
  defaultDueDate?: string | null;
  onCreateTask: (input: TaskInput) => Promise<void>;
}

export function QuickAddBar({
  inputRef,
  projects,
  defaultProjectId,
  defaultDueDate,
  onCreateTask,
}: QuickAddBarProps) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [dueDate, setDueDate] = useState<string>(defaultDueDate ?? '');
  const [projectId, setProjectId] = useState<string>(defaultProjectId ?? '');
  const [expanded, setExpanded] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const effectiveProjectId = projectId || defaultProjectId || '';
  const effectiveDueDate = dueDate !== '' ? dueDate : defaultDueDate || '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    try {
      await onCreateTask({
        title: trimmed,
        priority,
        status,
        dueDate: effectiveDueDate || null,
        projectId: effectiveProjectId || null,
      });
      setTitle('');
      setPriority('medium');
      setStatus('todo');
      setDueDate('');
      setProjectId('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="quick-add-card" onSubmit={handleSubmit}>
      <div className="quick-add-main">
        <Plus size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
        <input
          ref={inputRef}
          className="quick-add-input"
          type="text"
          placeholder="Add a task... (press N to focus, Enter to save)"
          value={title}
          onFocus={() => setExpanded(true)}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!title.trim() || submitting}
        >
          {submitting ? 'Adding...' : 'Add Task'}
        </button>
      </div>

      {(expanded || title.length > 0) && (
        <div className="quick-add-meta">
          <div className="quick-add-fields">
            <select
              className="select-input"
              aria-label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              <option value="low">Low priority</option>
              <option value="medium">Medium priority</option>
              <option value="high">High priority</option>
              <option value="urgent">Urgent</option>
            </select>

            <select
              className="select-input"
              aria-label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>

            <select
              className="select-input"
              aria-label="Project"
              value={effectiveProjectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="select-input"
              aria-label="Due date"
              value={effectiveDueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setDueDate(getLocalDateISO(0))}
            >
              Today
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setDueDate(getLocalDateISO(1))}
            >
              Tomorrow
            </button>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setExpanded(false)}
          >
            Collapse
          </button>
        </div>
      )}
    </form>
  );
}
