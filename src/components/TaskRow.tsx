import { Calendar, Check, CheckSquare, Clock, Edit3, Trash2 } from 'lucide-react';
import type { Project, Task, TaskStatus } from '../types';
import { formatDueDate, isDueToday, isOverdue } from '../utils/date';

const PRIORITY_LABELS: Record<Task['priority'], string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

interface TaskRowProps {
  task: Task;
  project?: Project;
  onToggleDone: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function TaskRow({
  task,
  project,
  onToggleDone,
  onStatusChange,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const isDone = task.status === 'done';
  const overdue = isOverdue(task);
  const dueToday = isDueToday(task.dueDate);
  const completedSubs = task.subtasks.filter((s) => s.completed).length;

  return (
    <div className={`task-row ${isDone ? 'is-done' : ''}`}>
      <div className="task-row-left">
        <button
          type="button"
          className={`check-btn ${isDone ? 'checked' : ''}`}
          aria-label={isDone ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
          onClick={() => onToggleDone(task)}
        >
          {isDone && <Check size={13} strokeWidth={3} />}
        </button>

        <div
          className="task-content"
          role="button"
          tabIndex={0}
          onClick={() => onEdit(task)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onEdit(task);
            }
          }}
        >
          <div className="task-title-line">
            <span className="task-title">{task.title}</span>
          </div>

          {task.description && <p className="task-desc-preview">{task.description}</p>}

          <div className="task-meta-line">
            <span className={`badge priority-${task.priority}`}>
              {PRIORITY_LABELS[task.priority]}
            </span>

            {task.status === 'in_progress' && (
              <span className="badge status-pill in_progress">
                <Clock size={11} />
                {STATUS_LABELS[task.status]}
              </span>
            )}

            {task.dueDate && (
              <span
                className={`badge due-pill ${overdue ? 'overdue' : dueToday ? 'today' : ''}`}
              >
                <Calendar size={11} />
                {overdue ? `Overdue · ${formatDueDate(task.dueDate)}` : formatDueDate(task.dueDate)}
              </span>
            )}

            {project && (
              <span className="badge project-pill">
                <span className="project-dot" style={{ background: project.color, width: 7, height: 7 }} />
                {project.name}
              </span>
            )}

            {task.subtasks.length > 0 && (
              <span className="badge tag-pill">
                <CheckSquare size={11} />
                {completedSubs}/{task.subtasks.length}
              </span>
            )}

            {task.tags.map((tag) => (
              <span key={tag} className="badge tag-pill">
                #{tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="task-row-actions">
        <select
          className="select-input"
          style={{ padding: '4px 6px', fontSize: '0.78rem' }}
          aria-label={`Status for ${task.title}`}
          value={task.status}
          onChange={(e) => onStatusChange(task, e.target.value as TaskStatus)}
        >
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="done">Done</option>
        </select>

        <button
          type="button"
          className="icon-btn"
          title="Edit task"
          aria-label={`Edit ${task.title}`}
          onClick={() => onEdit(task)}
        >
          <Edit3 size={15} />
        </button>

        <button
          type="button"
          className="icon-btn"
          title="Delete task"
          aria-label={`Delete ${task.title}`}
          onClick={() => onDelete(task)}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
