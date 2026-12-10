import { useEffect, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import type { Project, Task, TaskInput, TaskPriority, TaskStatus } from '../types';
import { getLocalDateISO } from '../utils/date';

interface TaskDetailModalProps {
  task: Task | null; // null = creating a brand-new detailed task
  initialStatus?: TaskStatus;
  initialProjectId?: string | null;
  projects: Project[];
  onClose: () => void;
  onSaveNew: (input: TaskInput) => Promise<void>;
  onUpdate: (id: string, updates: Partial<TaskInput>) => Promise<void>;
  onDelete: (task: Task) => Promise<void>;
  onAddSubtask: (taskId: string, title: string) => Promise<void>;
  onToggleSubtask: (taskId: string, subtaskId: string, completed: boolean) => Promise<void>;
  onDeleteSubtask: (taskId: string, subtaskId: string) => Promise<void>;
}

export function TaskDetailModal({
  task,
  initialStatus = 'todo',
  initialProjectId = null,
  projects,
  onClose,
  onSaveNew,
  onUpdate,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: TaskDetailModalProps) {
  const isNew = task === null;

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? initialStatus);
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '');
  const [projectId, setProjectId] = useState(task?.projectId ?? initialProjectId ?? '');
  const [tags, setTags] = useState<string[]>(task?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [localSubtasks, setLocalSubtasks] = useState<Array<{ title: string; completed: boolean }>>(
    []
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function addTag() {
    const clean = tagDraft.trim().replace(/^#/, '');
    if (clean && !tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setTagDraft('');
  }

  async function handleAddSubtask() {
    const clean = subtaskDraft.trim();
    if (!clean) return;
    if (isNew) {
      setLocalSubtasks((prev) => [...prev, { title: clean, completed: false }]);
      setSubtaskDraft('');
    } else {
      await onAddSubtask(task.id, clean);
      setSubtaskDraft('');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || saving) return;

    setSaving(true);
    try {
      const payload: TaskInput = {
        title: trimmed,
        description,
        status,
        priority,
        dueDate: dueDate || null,
        projectId: projectId || null,
        tags,
      };
      if (isNew) {
        await onSaveNew({ ...payload, subtasks: localSubtasks });
      } else {
        await onUpdate(task.id, payload);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Create Task' : 'Edit Task'}
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            {isNew ? 'New Task' : 'Task Details'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label className="field-label" htmlFor="task-title-input">
              Title
            </label>
            <input
              id="task-title-input"
              className="text-input"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-desc-input">
              Notes / Description
            </label>
            <textarea
              id="task-desc-input"
              className="textarea-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, links, or acceptance criteria..."
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="task-status-select">
                Status
              </label>
              <select
                id="task-status-select"
                className="select-input"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="task-priority-select">
                Priority
              </label>
              <select
                id="task-priority-select"
                className="select-input"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="task-project-select">
                Project
              </label>
              <select
                id="task-project-select"
                className="select-input"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              >
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="task-due-input">
                Due Date
              </label>
              <input
                id="task-due-input"
                className="text-input"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
              <div className="date-shortcuts">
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
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setDueDate(getLocalDateISO(7))}
                >
                  +7d
                </button>
                {dueDate && (
                  <button type="button" className="btn btn-sm" onClick={() => setDueDate('')}>
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Tags */}
          <div className="field">
            <span className="field-label">Tags</span>
            <div className="tags-editor">
              {tags.map((tag) => (
                <span key={tag} className="badge tag-pill">
                  #{tag}
                  <button
                    type="button"
                    className="tag-remove"
                    aria-label={`Remove tag ${tag}`}
                    onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <input
                className="text-input"
                style={{ width: 150, padding: '4px 8px' }}
                type="text"
                placeholder="Add tag + Enter"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
              />
              <button type="button" className="btn btn-sm" onClick={addTag}>
                Add
              </button>
            </div>
          </div>

          {/* Subtasks */}
          <div className="field">
            <span className="field-label">Checklist / Subtasks</span>
            <div className="subtask-list">
              {isNew
                ? localSubtasks.map((sub, idx) => (
                    <div key={idx} className="subtask-row">
                      <div className="subtask-row-left">
                        <button
                          type="button"
                          className={`check-btn ${sub.completed ? 'checked' : ''}`}
                          onClick={() =>
                            setLocalSubtasks((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, completed: !item.completed } : item
                              )
                            )
                          }
                        >
                          {sub.completed && <Check size={12} strokeWidth={3} />}
                        </button>
                        <span className={sub.completed ? 'subtask-done' : ''}>{sub.title}</span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 26, height: 26 }}
                        onClick={() =>
                          setLocalSubtasks((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                : task.subtasks.map((sub) => (
                    <div key={sub.id} className="subtask-row">
                      <div className="subtask-row-left">
                        <button
                          type="button"
                          className={`check-btn ${sub.completed ? 'checked' : ''}`}
                          onClick={() => onToggleSubtask(task.id, sub.id, !sub.completed)}
                        >
                          {sub.completed && <Check size={12} strokeWidth={3} />}
                        </button>
                        <span className={sub.completed ? 'subtask-done' : ''}>{sub.title}</span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 26, height: 26 }}
                        onClick={() => onDeleteSubtask(task.id, sub.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
            </div>

            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <input
                className="text-input"
                style={{ flex: 1 }}
                type="text"
                placeholder="Add a subtask..."
                value={subtaskDraft}
                onChange={(e) => setSubtaskDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
              />
              <button type="button" className="btn btn-sm" onClick={handleAddSubtask}>
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingTop: 10,
              borderTop: '1px solid var(--border-subtle)',
              gap: 10,
            }}
          >
            {!isNew ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  await onDelete(task);
                  onClose();
                }}
              >
                <Trash2 size={15} />
                Delete
              </button>
            ) : (
              <span />
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!title.trim() || saving}>
                {saving ? 'Saving...' : isNew ? 'Create Task' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
