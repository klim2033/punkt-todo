import { cleanTitle, newestFirst, TITLE_LIMIT, type Task } from '../types/task';

export const TASK_KEY = 'punkt.tasks.v1';
export const PREFS_KEY = 'punkt.preferences.v1';
export type StorageIssue = 'damaged' | 'read' | 'write';
export type TaskChange = (tasks: Task[]) => Task[];
interface Snapshot {
  tasks: Task[];
  issue: StorageIssue | null;
}

function isTask(value: unknown): value is Task {
  if (!value || typeof value !== 'object') return false;
  return (
    'id' in value &&
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    'title' in value &&
    typeof value.title === 'string' &&
    value.title.length <= TITLE_LIMIT &&
    cleanTitle(value.title).length > 0 &&
    'completed' in value &&
    typeof value.completed === 'boolean' &&
    'createdAt' in value &&
    typeof value.createdAt === 'number' &&
    Number.isSafeInteger(value.createdAt) &&
    value.createdAt >= 0
  );
}

export function decodeTasks(raw: string | null) {
  if (raw === null) return { tasks: [] as Task[], damaged: false };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { tasks: [] as Task[], damaged: true };
  }
  if (!Array.isArray(value)) return { tasks: [] as Task[], damaged: true };
  const ids = new Set<string>();
  const tasks: Task[] = [];
  for (const item of value) {
    if (isTask(item) && !ids.has(item.id)) {
      ids.add(item.id);
      tasks.push({
        id: item.id,
        title: item.title.trim(),
        completed: item.completed,
        createdAt: item.createdAt,
      });
    }
  }
  return { tasks: tasks.sort(newestFirst), damaged: tasks.length !== value.length };
}

export function preserveDamaged(key: string, raw: string) {
  const backupKey = key + '.recovery';
  const previous = localStorage.getItem(backupKey);
  if (previous === raw) return;
  const destination = previous === null ? backupKey : backupKey + '.' + crypto.randomUUID();
  localStorage.setItem(destination, raw);
}

// Failed changes stay replayable: a later save merges them with the current browser copy.
export class TaskStore {
  private snapshot: Snapshot = { tasks: [], issue: null };
  private pending: TaskChange[] = [];
  private listeners = new Set<() => void>();

  constructor() {
    this.refresh();
  }

  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(tasks: Task[], issue: StorageIssue | null) {
    this.snapshot = { tasks, issue };
    this.listeners.forEach((listener) => listener());
  }

  refresh = () => {
    try {
      const current = decodeTasks(localStorage.getItem(TASK_KEY));
      const tasks = this.pending.reduce((list, change) => change(list), current.tasks);
      this.publish(tasks, this.pending.length ? 'write' : current.damaged ? 'damaged' : null);
    } catch {
      this.publish(this.snapshot.tasks, 'read');
    }
  };

  update = (change?: TaskChange) => {
    if (change) this.pending.push(change);
    if (!this.pending.length) return this.refresh();
    let issue: StorageIssue = 'read';
    try {
      const raw = localStorage.getItem(TASK_KEY);
      const current = decodeTasks(raw);
      const tasks = this.pending.reduce((list, apply) => apply(list), current.tasks);
      issue = 'write';
      if (current.damaged && raw !== null) preserveDamaged(TASK_KEY, raw);
      localStorage.setItem(TASK_KEY, JSON.stringify(tasks));
      this.pending = [];
      this.publish(tasks, null);
    } catch {
      this.publish(change ? change(this.snapshot.tasks) : this.snapshot.tasks, issue);
    }
  };
}
