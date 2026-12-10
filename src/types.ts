export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ViewMode = 'list' | 'board';
export type SortOption = 'dueDate' | 'priority' | 'created' | 'title';
export type SmartFilter = 'all' | 'today' | 'upcoming' | 'high_priority' | 'completed';

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  position: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  projectId: string | null;
  tags: string[];
  position: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  subtasks: Subtask[];
}

export interface Project {
  id: string;
  name: string;
  color: string;
  position: number;
  createdAt: string;
  activeCount: number;
  totalCount: number;
}

export interface TaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  projectId?: string | null;
  tags?: string[];
  subtasks?: Array<{ title: string; completed?: boolean }>;
}
