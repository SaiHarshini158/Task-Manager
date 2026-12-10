import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const VALID_STATUSES = ['todo', 'in_progress', 'done'];
export const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const DEFAULT_PROJECTS = [
  { id: 'proj-work', name: 'Work', color: '#6366f1', position: 0 },
  { id: 'proj-personal', name: 'Personal', color: '#10b981', position: 1 },
  { id: 'proj-learning', name: 'Learning', color: '#f59e0b', position: 2 },
];

function localDateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createStore(dbPath, { seed = true } = {}) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#6366f1',
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
      priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
      due_date TEXT,
      project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
      tags TEXT NOT NULL DEFAULT '[]',
      position INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subtasks (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const hasSeeded = db.prepare("SELECT value FROM app_meta WHERE key = 'seeded'").get();
  if (seed && !hasSeeded) {
    const projectCount = db.prepare('SELECT COUNT(*) AS count FROM projects').get().count;
    const taskCount = db.prepare('SELECT COUNT(*) AS count FROM tasks').get().count;
    if (projectCount === 0 && taskCount === 0) {
      seedDatabase(db);
    }
    db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seeded', '1')").run();
  }

  function formatTaskRow(row, subtasksByTask) {
    let tags = [];
    try {
      const parsed = JSON.parse(row.tags);
      if (Array.isArray(parsed)) tags = parsed;
    } catch {
      tags = [];
    }

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status,
      priority: row.priority,
      dueDate: row.due_date,
      projectId: row.project_id,
      tags,
      position: row.position,
      completedAt: row.completed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      subtasks: subtasksByTask.get(row.id) ?? [],
    };
  }

  function loadSubtasksMap(taskIds) {
    const map = new Map();
    if (taskIds && taskIds.length === 0) return map;

    const rows = taskIds
      ? db
          .prepare(
            `SELECT id, task_id, title, completed, position FROM subtasks WHERE task_id IN (${taskIds
              .map(() => '?')
              .join(',')}) ORDER BY position ASC, rowid ASC`
          )
          .all(...taskIds)
      : db
          .prepare('SELECT id, task_id, title, completed, position FROM subtasks ORDER BY position ASC, rowid ASC')
          .all();

    for (const row of rows) {
      const list = map.get(row.task_id) ?? [];
      list.push({
        id: row.id,
        taskId: row.task_id,
        title: row.title,
        completed: Boolean(row.completed),
        position: row.position,
      });
      map.set(row.task_id, list);
    }
    return map;
  }

  function listProjects() {
    const rows = db
      .prepare(
        `SELECT p.id, p.name, p.color, p.position, p.created_at,
                COUNT(CASE WHEN t.status != 'done' THEN 1 END) AS active_count,
                COUNT(t.id) AS total_count
         FROM projects p
         LEFT JOIN tasks t ON t.project_id = p.id
         GROUP BY p.id
         ORDER BY p.position ASC, p.created_at ASC`
      )
      .all();

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      color: row.color,
      position: row.position,
      createdAt: row.created_at,
      activeCount: Number(row.active_count),
      totalCount: Number(row.total_count),
    }));
  }

  function createProject({ name, color = '#6366f1' }) {
    const trimmed = String(name ?? '').trim();
    if (!trimmed) {
      throw new ValidationError('Project name is required.');
    }
    const id = `proj-${randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const maxPos = db.prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM projects').get().max_pos;
    db.prepare('INSERT INTO projects (id, name, color, position, created_at) VALUES (?, ?, ?, ?, ?)').run(
      id,
      trimmed,
      String(color || '#6366f1'),
      maxPos + 1,
      now
    );
    return listProjects().find((p) => p.id === id);
  }

  function updateProject(id, updates) {
    const existing = db.prepare('SELECT id, name, color, position FROM projects WHERE id = ?').get(id);
    if (!existing) return null;

    const nextName = updates.name !== undefined ? String(updates.name).trim() : existing.name;
    if (!nextName) {
      throw new ValidationError('Project name cannot be empty.');
    }
    const nextColor = updates.color !== undefined ? String(updates.color) : existing.color;
    const nextPos = updates.position !== undefined ? Number(updates.position) : existing.position;

    db.prepare('UPDATE projects SET name = ?, color = ?, position = ? WHERE id = ?').run(
      nextName,
      nextColor,
      nextPos,
      id
    );
    return listProjects().find((p) => p.id === id);
  }

  function deleteProject(id) {
    const info = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    return info.changes > 0;
  }

  function listTasks() {
    const rows = db
      .prepare('SELECT * FROM tasks ORDER BY position ASC, created_at DESC')
      .all();
    const subtasksByTask = loadSubtasksMap();
    return rows.map((row) => formatTaskRow(row, subtasksByTask));
  }

  function getTask(id) {
    const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!row) return null;
    const subtasksByTask = loadSubtasksMap([id]);
    return formatTaskRow(row, subtasksByTask);
  }

  function createTask(input) {
    const title = String(input.title ?? '').trim();
    if (!title) {
      throw new ValidationError('Task title is required.');
    }

    const status = input.status ?? 'todo';
    if (!VALID_STATUSES.includes(status)) {
      throw new ValidationError(`Invalid status: ${status}`);
    }

    const priority = input.priority ?? 'medium';
    if (!VALID_PRIORITIES.includes(priority)) {
      throw new ValidationError(`Invalid priority: ${priority}`);
    }

    const projectId = input.projectId || null;
    if (projectId) {
      const proj = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
      if (!proj) {
        throw new ValidationError('Referenced project does not exist.');
      }
    }

    const dueDate = input.dueDate ? String(input.dueDate).slice(0, 10) : null;
    const tags = normalizeTags(input.tags);
    const description = String(input.description ?? '');
    const now = new Date().toISOString();
    const completedAt = status === 'done' ? now : null;
    const id = `task-${randomUUID().slice(0, 8)}`;
    const maxPos = db.prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM tasks').get().max_pos;

    db.prepare(
      `INSERT INTO tasks (id, title, description, status, priority, due_date, project_id, tags, position, completed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      title,
      description,
      status,
      priority,
      dueDate,
      projectId,
      JSON.stringify(tags),
      input.position !== undefined ? Number(input.position) : maxPos + 1,
      completedAt,
      now,
      now
    );

    if (Array.isArray(input.subtasks)) {
      const insertSub = db.prepare(
        'INSERT INTO subtasks (id, task_id, title, completed, position) VALUES (?, ?, ?, ?, ?)'
      );
      input.subtasks.forEach((sub, idx) => {
        const subTitle = String(sub?.title ?? sub ?? '').trim();
        if (subTitle) {
          insertSub.run(`sub-${randomUUID().slice(0, 8)}`, id, subTitle, sub?.completed ? 1 : 0, idx);
        }
      });
    }

    return getTask(id);
  }

  function updateTask(id, updates) {
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!existing) return null;

    const nextTitle = updates.title !== undefined ? String(updates.title).trim() : existing.title;
    if (!nextTitle) {
      throw new ValidationError('Task title cannot be empty.');
    }

    const nextStatus = updates.status !== undefined ? updates.status : existing.status;
    if (!VALID_STATUSES.includes(nextStatus)) {
      throw new ValidationError(`Invalid status: ${nextStatus}`);
    }

    const nextPriority = updates.priority !== undefined ? updates.priority : existing.priority;
    if (!VALID_PRIORITIES.includes(nextPriority)) {
      throw new ValidationError(`Invalid priority: ${nextPriority}`);
    }

    const nextProjectId =
      updates.projectId !== undefined ? (updates.projectId || null) : existing.project_id;
    if (nextProjectId) {
      const proj = db.prepare('SELECT id FROM projects WHERE id = ?').get(nextProjectId);
      if (!proj) {
        throw new ValidationError('Referenced project does not exist.');
      }
    }

    const nextDescription =
      updates.description !== undefined ? String(updates.description) : existing.description;
    const nextDueDate =
      updates.dueDate !== undefined
        ? updates.dueDate
          ? String(updates.dueDate).slice(0, 10)
          : null
        : existing.due_date;
    const nextTags =
      updates.tags !== undefined ? JSON.stringify(normalizeTags(updates.tags)) : existing.tags;
    const nextPosition =
      updates.position !== undefined ? Number(updates.position) : existing.position;

    const now = new Date().toISOString();
    let nextCompletedAt = existing.completed_at;
    if (nextStatus === 'done' && existing.status !== 'done') {
      nextCompletedAt = now;
    } else if (nextStatus !== 'done') {
      nextCompletedAt = null;
    }

    db.prepare(
      `UPDATE tasks
       SET title = ?, description = ?, status = ?, priority = ?, due_date = ?,
           project_id = ?, tags = ?, position = ?, completed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      nextTitle,
      nextDescription,
      nextStatus,
      nextPriority,
      nextDueDate,
      nextProjectId,
      nextTags,
      nextPosition,
      nextCompletedAt,
      now,
      id
    );

    return getTask(id);
  }

  function deleteTask(id) {
    const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    return info.changes > 0;
  }

  function addSubtask(taskId, title) {
    const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(taskId);
    if (!task) return null;

    const trimmed = String(title ?? '').trim();
    if (!trimmed) {
      throw new ValidationError('Subtask title is required.');
    }

    const id = `sub-${randomUUID().slice(0, 8)}`;
    const maxPos = db
      .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM subtasks WHERE task_id = ?')
      .get(taskId).max_pos;

    db.prepare(
      'INSERT INTO subtasks (id, task_id, title, completed, position) VALUES (?, ?, ?, 0, ?)'
    ).run(id, taskId, trimmed, maxPos + 1);
    db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), taskId);

    return getTask(taskId);
  }

  function updateSubtask(taskId, subtaskId, updates) {
    const existing = db
      .prepare('SELECT * FROM subtasks WHERE id = ? AND task_id = ?')
      .get(subtaskId, taskId);
    if (!existing) return null;

    const nextTitle = updates.title !== undefined ? String(updates.title).trim() : existing.title;
    if (!nextTitle) {
      throw new ValidationError('Subtask title cannot be empty.');
    }
    const nextCompleted =
      updates.completed !== undefined ? (updates.completed ? 1 : 0) : existing.completed;

    db.prepare('UPDATE subtasks SET title = ?, completed = ? WHERE id = ? AND task_id = ?').run(
      nextTitle,
      nextCompleted,
      subtaskId,
      taskId
    );
    db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), taskId);

    return getTask(taskId);
  }

  function deleteSubtask(taskId, subtaskId) {
    const info = db
      .prepare('DELETE FROM subtasks WHERE id = ? AND task_id = ?')
      .run(subtaskId, taskId);
    if (info.changes === 0) return null;
    db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), taskId);
    return getTask(taskId);
  }

  function close() {
    db.close();
  }

  return {
    listProjects,
    createProject,
    updateProject,
    deleteProject,
    listTasks,
    getTask,
    createTask,
    updateTask,
    deleteTask,
    addSubtask,
    updateSubtask,
    deleteSubtask,
    close,
  };
}

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  const unique = new Set();
  for (const tag of tags) {
    const clean = String(tag ?? '').trim();
    if (clean) unique.add(clean);
  }
  return [...unique];
}

function seedDatabase(db) {
  const now = new Date().toISOString();
  const insertProj = db.prepare(
    'INSERT INTO projects (id, name, color, position, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  for (const proj of DEFAULT_PROJECTS) {
    insertProj.run(proj.id, proj.name, proj.color, proj.position, now);
  }

  const starterTasks = [
    {
      id: 'task-welcome-1',
      title: 'Review weekly priorities and sprint goals',
      description: 'Confirm top 3 deliverables for the week and unblock any pending dependencies.',
      status: 'in_progress',
      priority: 'high',
      dueDate: localDateOffset(0),
      projectId: 'proj-work',
      tags: ['planning', 'focus'],
      position: 0,
      subtasks: [
        { title: 'Check open blockers with team', completed: true },
        { title: 'Finalize timeline milestones', completed: false },
      ],
    },
    {
      id: 'task-welcome-2',
      title: 'Prepare design walkthrough slides',
      description: 'Summarize component hierarchy, keyboard shortcuts, and responsive breakpoints.',
      status: 'todo',
      priority: 'urgent',
      dueDate: localDateOffset(1),
      projectId: 'proj-work',
      tags: ['design'],
      position: 1,
      subtasks: [
        { title: 'Export updated UI screenshots', completed: false },
        { title: 'Add speaker notes', completed: false },
      ],
    },
    {
      id: 'task-welcome-3',
      title: 'Schedule dentist checkup & renew gym pass',
      description: 'Call clinic before 5 PM and check monthly membership options.',
      status: 'todo',
      priority: 'medium',
      dueDate: localDateOffset(3),
      projectId: 'proj-personal',
      tags: ['errands', 'health'],
      position: 2,
      subtasks: [],
    },
    {
      id: 'task-welcome-4',
      title: 'Read SQLite indexing & query planner guide',
      description: 'Take notes on composite indexes and covering queries.',
      status: 'todo',
      priority: 'low',
      dueDate: localDateOffset(5),
      projectId: 'proj-learning',
      tags: ['database', 'reading'],
      position: 3,
      subtasks: [],
    },
    {
      id: 'task-welcome-5',
      title: 'Set up automated project backups',
      description: 'Verified local snapshot script runs cleanly.',
      status: 'done',
      priority: 'medium',
      dueDate: localDateOffset(-1),
      projectId: 'proj-work',
      tags: ['ops'],
      position: 4,
      completedAt: now,
      subtasks: [],
    },
  ];

  const insertTask = db.prepare(
    `INSERT INTO tasks (id, title, description, status, priority, due_date, project_id, tags, position, completed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertSub = db.prepare(
    'INSERT INTO subtasks (id, task_id, title, completed, position) VALUES (?, ?, ?, ?, ?)'
  );

  for (const task of starterTasks) {
    insertTask.run(
      task.id,
      task.title,
      task.description,
      task.status,
      task.priority,
      task.dueDate,
      task.projectId,
      JSON.stringify(task.tags),
      task.position,
      task.completedAt ?? null,
      now,
      now
    );
    task.subtasks.forEach((sub, idx) => {
      insertSub.run(`sub-${randomUUID().slice(0, 8)}`, task.id, sub.title, sub.completed ? 1 : 0, idx);
    });
  }
}
