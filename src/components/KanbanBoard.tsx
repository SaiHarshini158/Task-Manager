import { useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, CheckSquare, Plus, Trash2 } from 'lucide-react';
import type { Project, Task, TaskStatus } from '../types';
import { formatDueDate, isDueToday, isOverdue } from '../utils/date';

const COLUMNS: Array<{ id: TaskStatus; title: string; dotColor: string }> = [
  { id: 'todo', title: 'To Do', dotColor: '#94a3b8' },
  { id: 'in_progress', title: 'In Progress', dotColor: '#6366f1' },
  { id: 'done', title: 'Done', dotColor: '#10b981' },
];

interface KanbanBoardProps {
  tasks: Task[];
  projectsById: Map<string, Project>;
  onStatusChange: (task: Task, status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onNewInStatus: (status: TaskStatus) => void;
}

export function KanbanBoard({
  tasks,
  projectsById,
  onStatusChange,
  onEdit,
  onDelete,
  onNewInStatus,
}: KanbanBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  return (
    <div className="board-grid">
      {COLUMNS.map((col, colIdx) => {
        const colTasks = tasks.filter((t) => t.status === col.id);
        return (
          <div
            key={col.id}
            className={`board-column ${dragOverCol === col.id ? 'drag-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverCol !== col.id) setDragOverCol(col.id);
            }}
            onDragLeave={() => {
              if (dragOverCol === col.id) setDragOverCol(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverCol(null);
              const taskId = e.dataTransfer.getData('text/plain') || draggingId;
              setDraggingId(null);
              const task = tasks.find((t) => t.id === taskId);
              if (task && task.status !== col.id) {
                onStatusChange(task, col.id);
              }
            }}
          >
            <div className="board-col-header">
              <div className="board-col-title">
                <span className="project-dot" style={{ background: col.dotColor }} />
                <span>{col.title}</span>
                <span className="count-pill">{colTasks.length}</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                title={`Add task to ${col.title}`}
                aria-label={`Add task to ${col.title}`}
                onClick={() => onNewInStatus(col.id)}
              >
                <Plus size={15} />
              </button>
            </div>

            {colTasks.map((task) => {
              const project = task.projectId ? projectsById.get(task.projectId) : undefined;
              const overdue = isOverdue(task);
              const dueToday = isDueToday(task.dueDate);
              const completedSubs = task.subtasks.filter((s) => s.completed).length;

              return (
                <div
                  key={task.id}
                  className="board-card"
                  draggable
                  onDragStart={(e) => {
                    setDraggingId(task.id);
                    e.dataTransfer.setData('text/plain', task.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDragOverCol(null);
                  }}
                  onClick={() => onEdit(task)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span
                      className="task-title"
                      style={{
                        textDecoration: task.status === 'done' ? 'line-through' : 'none',
                        color: task.status === 'done' ? 'var(--text-muted)' : undefined,
                      }}
                    >
                      {task.title}
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 24, height: 24 }}
                      aria-label={`Delete ${task.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(task);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {task.description && (
                    <p className="task-desc-preview" style={{ whiteSpace: 'normal' }}>
                      {task.description.length > 90
                        ? `${task.description.slice(0, 90)}...`
                        : task.description}
                    </p>
                  )}

                  <div className="task-meta-line" style={{ marginTop: 2 }}>
                    <span className={`badge priority-${task.priority}`}>{task.priority}</span>
                    {task.dueDate && (
                      <span
                        className={`badge due-pill ${overdue ? 'overdue' : dueToday ? 'today' : ''}`}
                      >
                        <Calendar size={11} />
                        {formatDueDate(task.dueDate)}
                      </span>
                    )}
                    {project && (
                      <span className="badge project-pill">
                        <span
                          className="project-dot"
                          style={{ background: project.color, width: 7, height: 7 }}
                        />
                        {project.name}
                      </span>
                    )}
                    {task.subtasks.length > 0 && (
                      <span className="badge tag-pill">
                        <CheckSquare size={11} />
                        {completedSubs}/{task.subtasks.length}
                      </span>
                    )}
                  </div>

                  <div className="board-card-footer" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={colIdx === 0}
                      title="Move left"
                      aria-label="Move left"
                      onClick={() => onStatusChange(task, COLUMNS[colIdx - 1].id)}
                    >
                      <ArrowLeft size={14} />
                    </button>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Click to edit
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={colIdx === COLUMNS.length - 1}
                      title="Move right"
                      aria-label="Move right"
                      onClick={() => onStatusChange(task, COLUMNS[colIdx + 1].id)}
                    >
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              );
            })}

            {colTasks.length === 0 && (
              <div
                style={{
                  textAlign: 'center',
                  padding: '28px 12px',
                  color: 'var(--text-muted)',
                  fontSize: '0.84rem',
                  border: '1px dashed var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                Drop tasks here
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
