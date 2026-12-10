import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createStore } from './db.js';
import { createApp } from './app.js';

describe('TaskFlow API', () => {
  let store;
  let server;
  let baseUrl;

  before(async () => {
    store = createStore(':memory:', { seed: false });
    const app = createApp(store);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    store.close();
  });

  async function request(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const body = await res.json();
    return { status: res.status, body };
  }

  it('reports healthy status', async () => {
    const { status, body } = await request('/api/health');
    assert.equal(status, 200);
    assert.equal(body.ok, true);
  });

  it('creates, updates, and deletes a project', async () => {
    const created = await request('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name: 'Launch', color: '#ec4899' }),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.project.name, 'Launch');

    const projId = created.body.project.id;
    const updated = await request(`/api/projects/${projId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name: 'Q4 Launch' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.project.name, 'Q4 Launch');

    const list = await request('/api/projects');
    assert.equal(list.body.projects.length, 1);

    const removed = await request(`/api/projects/${projId}`, { method: 'DELETE' });
    assert.equal(removed.status, 200);
  });

  it('creates, updates, manages subtasks, and deletes tasks', async () => {
    const proj = await request('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name: 'Engineering', color: '#3b82f6' }),
    });
    const projectId = proj.body.project.id;

    // Validation check
    const invalid = await request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: '   ' }),
    });
    assert.equal(invalid.status, 400);

    // Create task
    const created = await request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Write integration tests',
        description: 'Cover all API endpoints',
        priority: 'high',
        status: 'in_progress',
        dueDate: '2026-12-15',
        projectId,
        tags: ['qa', 'backend', 'qa'],
      }),
    });
    assert.equal(created.status, 201);
    const taskId = created.body.task.id;
    assert.deepEqual(created.body.task.tags, ['qa', 'backend']);
    assert.equal(created.body.task.priority, 'high');

    // Add & toggle subtask
    const subAdded = await request(`/api/tasks/${taskId}/subtasks`, {
      method: 'POST',
      body: JSON.stringify({ title: 'Test project CRUD' }),
    });
    assert.equal(subAdded.status, 201);
    assert.equal(subAdded.body.task.subtasks.length, 1);
    const subId = subAdded.body.task.subtasks[0].id;

    const subToggled = await request(`/api/tasks/${taskId}/subtasks/${subId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(subToggled.status, 200);
    assert.equal(subToggled.body.task.subtasks[0].completed, true);

    // Mark task done sets completedAt, moving back clears it
    const markedDone = await request(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'done' }),
    });
    assert.equal(markedDone.status, 200);
    assert.ok(markedDone.body.task.completedAt);

    const reopened = await request(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'todo' }),
    });
    assert.equal(reopened.status, 200);
    assert.equal(reopened.body.task.completedAt, null);

    // Delete subtask and task
    const subDeleted = await request(`/api/tasks/${taskId}/subtasks/${subId}`, {
      method: 'DELETE',
    });
    assert.equal(subDeleted.status, 200);
    assert.equal(subDeleted.body.task.subtasks.length, 0);

    const taskDeleted = await request(`/api/tasks/${taskId}`, { method: 'DELETE' });
    assert.equal(taskDeleted.status, 200);
  });
});
