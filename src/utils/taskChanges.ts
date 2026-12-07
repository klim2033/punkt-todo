import { cleanTitle, newestFirst, TITLE_LIMIT, type Task } from '../types/task';

export type TaskChange =
  | { kind: 'add'; tasks: Task[] }
  | { kind: 'rename'; id: string; title: string }
  | { kind: 'complete'; id: string; completed: boolean }
  | { kind: 'remove'; ids: string[] };

const validId = (id: unknown): id is string => typeof id === 'string' && id.trim().length > 0;
const validTitle = (title: unknown): title is string =>
  typeof title === 'string' && title.length <= TITLE_LIMIT && cleanTitle(title).length > 0;

export function isTask(value: unknown): value is Task {
  return (
    !!value &&
    typeof value === 'object' &&
    'id' in value &&
    validId(value.id) &&
    'title' in value &&
    validTitle(value.title) &&
    'completed' in value &&
    typeof value.completed === 'boolean' &&
    'createdAt' in value &&
    typeof value.createdAt === 'number' &&
    Number.isSafeInteger(value.createdAt) &&
    value.createdAt >= 0
  );
}

export function isChange(value: unknown): value is TaskChange {
  if (!value || typeof value !== 'object' || !('kind' in value)) return false;
  switch (value.kind) {
    case 'add':
      return 'tasks' in value && Array.isArray(value.tasks) && value.tasks.every(isTask);
    case 'rename':
      return 'id' in value && validId(value.id) && 'title' in value && validTitle(value.title);
    case 'complete':
      return (
        'id' in value &&
        validId(value.id) &&
        'completed' in value &&
        typeof value.completed === 'boolean'
      );
    case 'remove':
      return 'ids' in value && Array.isArray(value.ids) && value.ids.every(validId);
    default:
      return false;
  }
}

export function applyChange(tasks: Task[], change: TaskChange): Task[] {
  switch (change.kind) {
    case 'add': {
      const byId = new Map(tasks.map((task) => [task.id, task]));
      for (const task of change.tasks) if (!byId.has(task.id)) byId.set(task.id, task);
      return [...byId.values()].sort(newestFirst);
    }
    case 'rename':
      return tasks.map((task) =>
        task.id === change.id ? { ...task, title: change.title } : task,
      );
    case 'complete':
      return tasks.map((task) =>
        task.id === change.id ? { ...task, completed: change.completed } : task,
      );
    case 'remove': {
      const ids = new Set(change.ids);
      return tasks.filter((task) => !ids.has(task.id));
    }
  }
}
