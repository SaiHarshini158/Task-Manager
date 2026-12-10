import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Columns3,
  List,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import { api } from './api';
import { KanbanBoard } from './components/KanbanBoard';
import { QuickAddBar } from './components/QuickAddBar';
import { Sidebar } from './components/Sidebar';
import { TaskDetailModal } from './components/TaskDetailModal';
import { TaskRow } from './components/TaskRow';
import type {
  Project,
  SmartFilter,
  SortOption,
  Task,
  TaskInput,
  TaskPriority,
  TaskStatus,
  ViewMode,
} from './types';
import { getLocalDateISO, isDueToday, isOverdue, isUpcoming } from './utils/date';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const FILTER_TITLES: Record<SmartFilter, string> = {
  all: 'All Tasks',
  today: 'Today',
  upcoming: 'Upcoming (Next 7 Days)',
  high_priority: 'High Priority',
  completed: 'Completed',
};

export function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<SmartFilter>('all');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('dueDate');
  const [hideCompletedInList, setHideCompletedInList] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modalState, setModalState] = useState<
    | { open: false }
    | { open: true; taskId: string | null; initialStatus?: TaskStatus }
  >({ open: false });

  const [toast, setToast] = useState<{
    message: string;
    deletedTask?: Task;
  } | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('taskflow-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const searchRef = useRef<HTMLInputElement>(null);
  const quickAddRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('taskflow-theme', theme);
  }, [theme]);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [projList, taskList] = await Promise.all([api.listProjects(), api.listTasks()]);
      setProjects(projList);
      setTasks(taskList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Global keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        quickAddRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function showToast(message: string, deletedTask?: Task) {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, deletedTask });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5000);
  }

  const refreshProjects = useCallback(async () => {
    const projList = await api.listProjects();
    setProjects(projList);
  }, []);

  const projectsById = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const smartCounts = useMemo<Record<SmartFilter, number>>(() => {
    return {
      all: tasks.filter((t) => t.status !== 'done').length,
      today: tasks.filter(
        (t) => t.status !== 'done' && (isDueToday(t.dueDate) || isOverdue(t))
      ).length,
      upcoming: tasks.filter((t) => t.status !== 'done' && isUpcoming(t.dueDate)).length,
      high_priority: tasks.filter(
        (t) => t.status !== 'done' && (t.priority === 'high' || t.priority === 'urgent')
      ).length,
      completed: tasks.filter((t) => t.status === 'done').length,
    };
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = tasks.filter((task) => {
      if (activeProjectId !== null) {
        if (task.projectId !== activeProjectId) return false;
      } else {
        switch (activeFilter) {
          case 'today':
            if (task.status === 'done' || (!isDueToday(task.dueDate) && !isOverdue(task))) {
              return false;
            }
            break;
          case 'upcoming':
            if (task.status === 'done' || !isUpcoming(task.dueDate)) return false;
            break;
          case 'high_priority':
            if (task.status === 'done' || (task.priority !== 'high' && task.priority !== 'urgent')) {
              return false;
            }
            break;
          case 'completed':
            if (task.status !== 'done') return false;
            break;
          case 'all':
          default:
            break;
        }
      }

      if (
        hideCompletedInList &&
        viewMode === 'list' &&
        activeFilter !== 'completed' &&
        task.status === 'done'
      ) {
        return false;
      }

      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false;
      }

      if (q) {
        const projectName = task.projectId ? projectsById.get(task.projectId)?.name ?? '' : '';
        const haystack = [task.title, task.description, projectName, ...task.tags]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      // Keep completed tasks after active tasks in list view unless viewing Completed
      if (activeFilter !== 'completed' && viewMode === 'list') {
        const aDone = a.status === 'done' ? 1 : 0;
        const bDone = b.status === 'done' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
      }

      switch (sortBy) {
        case 'priority':
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        case 'title':
          return a.title.localeCompare(b.title);
        case 'created':
          return b.createdAt.localeCompare(a.createdAt);
        case 'dueDate':
        default:
          if (a.dueDate && b.dueDate) {
            const cmp = a.dueDate.localeCompare(b.dueDate);
            if (cmp !== 0) return cmp;
          } else if (a.dueDate && !b.dueDate) {
            return -1;
          } else if (!a.dueDate && b.dueDate) {
            return 1;
          }
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
    });
  }, [
    tasks,
    activeProjectId,
    activeFilter,
    hideCompletedInList,
    viewMode,
    priorityFilter,
    searchQuery,
    projectsById,
    sortBy,
  ]);

  const stats = useMemo(() => {
    const active = tasks.filter((t) => t.status !== 'done').length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const overdue = tasks.filter((t) => isOverdue(t)).length;
    return { active, done, overdue };
  }, [tasks]);

  // Handlers
  async function handleCreateTask(input: TaskInput) {
    const created = await api.createTask(input);
    setTasks((prev) => [created, ...prev]);
    await refreshProjects();
  }

  async function handleUpdateTask(id: string, updates: Partial<TaskInput>) {
    const updated = await api.updateTask(id, updates);
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
    await refreshProjects();
  }

  async function handleToggleDone(task: Task) {
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    await handleUpdateTask(task.id, { status: nextStatus });
  }

  async function handleStatusChange(task: Task, status: TaskStatus) {
    if (task.status === status) return;
    await handleUpdateTask(task.id, { status });
  }

  async function handleDeleteTask(task: Task) {
    await api.deleteTask(task.id);
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    await refreshProjects();
    showToast(`Deleted "${task.title}"`, task);
  }

  async function handleUndoDelete() {
    if (!toast?.deletedTask) return;
    const t = toast.deletedTask;
    setToast(null);
    const restored = await api.createTask({
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate,
      projectId: t.projectId,
      tags: t.tags,
      subtasks: t.subtasks.map((s) => ({ title: s.title, completed: s.completed })),
    });
    setTasks((prev) => [restored, ...prev]);
    await refreshProjects();
  }

  async function handleCreateProject(name: string, color: string) {
    const created = await api.createProject({ name, color });
    setProjects((prev) => [...prev, created]);
  }

  async function handleDeleteProject(id: string) {
    await api.deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setTasks((prev) => prev.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)));
    if (activeProjectId === id) {
      setActiveProjectId(null);
      setActiveFilter('all');
    }
  }

  async function handleAddSubtask(taskId: string, title: string) {
    const updated = await api.addSubtask(taskId, title);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
  }

  async function handleToggleSubtask(taskId: string, subtaskId: string, completed: boolean) {
    const updated = await api.updateSubtask(taskId, subtaskId, { completed });
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
  }

  async function handleDeleteSubtask(taskId: string, subtaskId: string) {
    const updated = await api.deleteSubtask(taskId, subtaskId);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
  }

  const activeProject = activeProjectId ? projectsById.get(activeProjectId) : undefined;
  const pageTitle = activeProject ? activeProject.name : FILTER_TITLES[activeFilter];
  const editingTask =
    modalState.open && modalState.taskId
      ? tasks.find((t) => t.id === modalState.taskId) ?? null
      : null;

  return (
    <div className="app-shell">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeFilter={activeProjectId ? null : activeFilter}
        activeProjectId={activeProjectId}
        onSelectFilter={(filter) => {
          setActiveProjectId(null);
          setActiveFilter(filter);
        }}
        onSelectProject={(projectId) => {
          setActiveProjectId(projectId);
        }}
        projects={projects}
        counts={smartCounts}
        onCreateProject={handleCreateProject}
        onDeleteProject={handleDeleteProject}
      />

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="page-title">
                {activeProject && (
                  <span
                    className="project-dot"
                    style={{ background: activeProject.color, width: 12, height: 12 }}
                  />
                )}
                {pageTitle}
              </h1>
              <p className="page-subtitle">
                {visibleTasks.length} {visibleTasks.length === 1 ? 'task' : 'tasks'} shown
              </p>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={15} className="search-icon" />
              <input
                ref={searchRef}
                className="search-input"
                type="search"
                placeholder="Search tasks..."
                aria-label="Search tasks"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {!searchQuery && <span className="kbd-hint">/</span>}
            </div>

            <div className="segmented" role="group" aria-label="View mode">
              <button
                type="button"
                className={`segmented-btn ${viewMode === 'list' ? 'active' : ''}`}
                onClick={() => setViewMode('list')}
              >
                <List size={15} />
                List
              </button>
              <button
                type="button"
                className={`segmented-btn ${viewMode === 'board' ? 'active' : ''}`}
                onClick={() => setViewMode('board')}
              >
                <Columns3 size={15} />
                Board
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setModalState({ open: true, taskId: null, initialStatus: 'todo' })}
            >
              <Plus size={16} />
              New Task
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle color theme"
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </header>

        <div className="workspace-scroll">
          {error && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--danger-soft)',
                color: 'var(--danger)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>{error}</span>
              <button type="button" className="btn btn-sm" onClick={loadData}>
                Retry
              </button>
            </div>
          )}

          <div className="controls-row">
            <div className="stats-strip">
              <span className="stat-chip">
                Active: <strong>{stats.active}</strong>
              </span>
              <span className="stat-chip">
                Completed: <strong>{stats.done}</strong>
              </span>
              {stats.overdue > 0 && (
                <span className="stat-chip overdue">
                  Overdue: <strong>{stats.overdue}</strong>
                </span>
              )}
            </div>

            <div className="filter-controls">
              <select
                className="select-input"
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
              >
                <option value="all">All priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                className="select-input"
                aria-label="Sort tasks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
              >
                <option value="dueDate">Sort: Due date</option>
                <option value="priority">Sort: Priority</option>
                <option value="created">Sort: Newest</option>
                <option value="title">Sort: Title</option>
              </select>

              {viewMode === 'list' && activeFilter !== 'completed' && (
                <button
                  type="button"
                  className={`btn btn-sm ${hideCompletedInList ? 'btn-primary' : ''}`}
                  onClick={() => setHideCompletedInList((v) => !v)}
                >
                  {hideCompletedInList ? 'Showing Active' : 'Hide Done'}
                </button>
              )}
            </div>
          </div>

          <QuickAddBar
            inputRef={quickAddRef}
            projects={projects}
            defaultProjectId={activeProjectId}
            defaultDueDate={activeFilter === 'today' ? getLocalDateISO(0) : null}
            onCreateTask={handleCreateTask}
          />

          {loading ? (
            <div className="empty-state">
              <p>Loading your tasks...</p>
            </div>
          ) : visibleTasks.length === 0 ? (
            <div className="empty-state">
              <CheckCircle2 size={36} style={{ color: 'var(--accent)', opacity: 0.8 }} />
              <h3>No tasks match this view</h3>
              <p>Add a new task above or adjust your search and filters.</p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="task-list">
              {visibleTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  project={task.projectId ? projectsById.get(task.projectId) : undefined}
                  onToggleDone={handleToggleDone}
                  onStatusChange={handleStatusChange}
                  onEdit={(t) => setModalState({ open: true, taskId: t.id })}
                  onDelete={handleDeleteTask}
                />
              ))}
            </div>
          ) : (
            <KanbanBoard
              tasks={visibleTasks}
              projectsById={projectsById}
              onStatusChange={handleStatusChange}
              onEdit={(t) => setModalState({ open: true, taskId: t.id })}
              onDelete={handleDeleteTask}
              onNewInStatus={(status) =>
                setModalState({ open: true, taskId: null, initialStatus: status })
              }
            />
          )}
        </div>
      </main>

      {modalState.open && (
        <TaskDetailModal
          task={editingTask}
          initialStatus={modalState.initialStatus}
          initialProjectId={activeProjectId}
          projects={projects}
          onClose={() => setModalState({ open: false })}
          onSaveNew={handleCreateTask}
          onUpdate={handleUpdateTask}
          onDelete={handleDeleteTask}
          onAddSubtask={handleAddSubtask}
          onToggleSubtask={handleToggleSubtask}
          onDeleteSubtask={handleDeleteSubtask}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          {toast.deletedTask && (
            <button type="button" className="toast-action" onClick={handleUndoDelete}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export default App;
