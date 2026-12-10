import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ValidationError } from './db.js';

export function createApp(store, { distDir } = {}) {
  const app = express();
  app.use(express.json());

  const handle = (fn) => (req, res, next) => {
    try {
      fn(req, res, next);
    } catch (err) {
      next(err);
    }
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Projects
  app.get(
    '/api/projects',
    handle((_req, res) => {
      res.json({ projects: store.listProjects() });
    })
  );

  app.post(
    '/api/projects',
    handle((req, res) => {
      const project = store.createProject(req.body ?? {});
      res.status(201).json({ project });
    })
  );

  app.patch(
    '/api/projects/:id',
    handle((req, res) => {
      const project = store.updateProject(req.params.id, req.body ?? {});
      if (!project) return res.status(404).json({ error: 'Project not found.' });
      res.json({ project });
    })
  );

  app.delete(
    '/api/projects/:id',
    handle((req, res) => {
      const deleted = store.deleteProject(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Project not found.' });
      res.json({ ok: true });
    })
  );

  // Tasks
  app.get(
    '/api/tasks',
    handle((_req, res) => {
      res.json({ tasks: store.listTasks() });
    })
  );

  app.get(
    '/api/tasks/:id',
    handle((req, res) => {
      const task = store.getTask(req.params.id);
      if (!task) return res.status(404).json({ error: 'Task not found.' });
      res.json({ task });
    })
  );

  app.post(
    '/api/tasks',
    handle((req, res) => {
      const task = store.createTask(req.body ?? {});
      res.status(201).json({ task });
    })
  );

  app.patch(
    '/api/tasks/:id',
    handle((req, res) => {
      const task = store.updateTask(req.params.id, req.body ?? {});
      if (!task) return res.status(404).json({ error: 'Task not found.' });
      res.json({ task });
    })
  );

  app.delete(
    '/api/tasks/:id',
    handle((req, res) => {
      const deleted = store.deleteTask(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Task not found.' });
      res.json({ ok: true });
    })
  );

  // Subtasks
  app.post(
    '/api/tasks/:id/subtasks',
    handle((req, res) => {
      const task = store.addSubtask(req.params.id, req.body?.title);
      if (!task) return res.status(404).json({ error: 'Task not found.' });
      res.status(201).json({ task });
    })
  );

  app.patch(
    '/api/tasks/:id/subtasks/:subtaskId',
    handle((req, res) => {
      const task = store.updateSubtask(req.params.id, req.params.subtaskId, req.body ?? {});
      if (!task) return res.status(404).json({ error: 'Task or subtask not found.' });
      res.json({ task });
    })
  );

  app.delete(
    '/api/tasks/:id/subtasks/:subtaskId',
    handle((req, res) => {
      const task = store.deleteSubtask(req.params.id, req.params.subtaskId);
      if (!task) return res.status(404).json({ error: 'Task or subtask not found.' });
      res.json({ task });
    })
  );

  // Serve built frontend in production when dist exists
  if (distDir && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
