import type { Task } from '../types';

export function getLocalDateISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isOverdue(task: Pick<Task, 'dueDate' | 'status'>): boolean {
  if (!task.dueDate || task.status === 'done') return false;
  return task.dueDate < getLocalDateISO(0);
}

export function isDueToday(dueDate: string | null): boolean {
  if (!dueDate) return false;
  return dueDate === getLocalDateISO(0);
}

export function isUpcoming(dueDate: string | null): boolean {
  if (!dueDate) return false;
  const today = getLocalDateISO(0);
  const nextWeek = getLocalDateISO(7);
  return dueDate >= today && dueDate <= nextWeek;
}

export function formatDueDate(dueDate: string | null): string {
  if (!dueDate) return '';
  const today = getLocalDateISO(0);
  const tomorrow = getLocalDateISO(1);
  const yesterday = getLocalDateISO(-1);

  if (dueDate === today) return 'Today';
  if (dueDate === tomorrow) return 'Tomorrow';
  if (dueDate === yesterday) return 'Yesterday';

  const [y, m, d] = dueDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const currentYear = new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(y !== currentYear ? { year: 'numeric' } : {}),
  });
}
