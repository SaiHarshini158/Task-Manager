import type { Project, Task, TaskInput } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Projects
  async listProjects(): Promise<Project[]> {
    const data = await request<{ projects: Project[] }>('/api/projects');
    return data.projects;
  },

  async createProject(input: { name: string; color: string }): Promise<Project> {
    const data = await request<{ project: Project }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return data.project;
  },

  async deleteProject(id: string): Promise<void> {
    await request(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Tasks
  async listTasks(): Promise<Task[]> {
    const data = await request<{ tasks: Task[] }>('/api/tasks');
    return data.tasks;
  },

  async createTask(input: TaskInput): Promise<Task> {
    const data = await request<{ task: Task }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return data.task;
  },

  async updateTask(id: string, updates: Partial<TaskInput> & { position?: number }): Promise<Task> {
    const data = await request<{ task: Task }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return data.task;
  },

  async deleteTask(id: string): Promise<void> {
    await request(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Subtasks
  async addSubtask(taskId: string, title: string): Promise<Task> {
    const data = await request<{ task: Task }>(
      `/api/tasks/${encodeURIComponent(taskId)}/subtasks`,
      {
        method: 'POST',
        body: JSON.stringify({ title }),
      }
    );
    return data.task;
  },

  async updateSubtask(
    taskId: string,
    subtaskId: string,
    updates: { title?: string; completed?: boolean }
  ): Promise<Task> {
    const data = await request<{ task: Task }>(
      `/api/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(subtaskId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
    return data.task;
  },

  async deleteSubtask(taskId: string, subtaskId: string): Promise<Task> {
    const data = await request<{ task: Task }>(
      `/api/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(subtaskId)}`,
      {
        method: 'DELETE',
      }
    );
    return data.task;
  },
};
