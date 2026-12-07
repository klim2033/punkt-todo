export interface Task {
  id: string;
  title: string;
  completed: boolean;
  createdAt: number;
}

export type Filter = 'all' | 'active' | 'done';
export const TITLE_LIMIT = 300;

export function cleanTitle(value: string) {
  return value.trim().slice(0, TITLE_LIMIT).trimEnd();
}

export function newestFirst(a: Task, b: Task) {
  return b.createdAt - a.createdAt || b.id.localeCompare(a.id);
}

export function taskWord(count: number) {
  const last = count % 10;
  const teens = count % 100;
  if (teens >= 11 && teens <= 14) return 'задач';
  if (last === 1) return 'задача';
  return last >= 2 && last <= 4 ? 'задачи' : 'задач';
}
