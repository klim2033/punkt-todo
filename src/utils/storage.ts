import { newestFirst, type Task } from '../types/task';
import { newId } from './id';
import { applyChange, isChange, isTask, type TaskChange } from './taskChanges';

export const TASK_KEY = 'punkt.tasks.v1';
export const PREFS_KEY = 'punkt.preferences.v1';
export const THEME_KEY = 'punkt.theme.v1';
export const SHORTCUT_KEY = 'punkt.shortcut.v1';
export type StorageIssue = 'damaged' | 'read' | 'write';
export const CHANGE_PREFIX = TASK_KEY + '.change.';
interface Snapshot {
  tasks: Task[];
  issue: StorageIssue | null;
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
  const destination = previous === null ? backupKey : backupKey + '.' + newId();
  localStorage.setItem(destination, raw);
}

// Each action has its own durable key, including while another tab holds the snapshot lock.
function readStored() {
  const keys = Object.keys(localStorage)
    .filter((key) => key.startsWith(CHANGE_PREFIX))
    .sort();
  const damaged: string[] = [];
  const raw = localStorage.getItem(TASK_KEY);
  const base = decodeTasks(raw);
  if (base.damaged && raw !== null) damaged.push(raw);
  let tasks = base.tasks;
  for (const key of keys) {
    const entry = localStorage.getItem(key);
    if (entry === null) continue;
    try {
      const batch: unknown = JSON.parse(entry);
      if (Array.isArray(batch) && batch.every(isChange))
        tasks = batch.reduce(applyChange, tasks);
      else damaged.push(entry);
    } catch {
      damaged.push(entry);
    }
  }
  return { tasks, keys, damaged };
}

export class TaskStore {
  private snapshot: Snapshot = { tasks: [], issue: null };
  private pending: TaskChange[] = [];
  private listeners = new Set<() => void>();
  private lastStamp = 0;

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
      const current = readStored();
      const tasks = this.pending.reduce(applyChange, current.tasks);
      this.publish(
        tasks,
        this.pending.length ? 'write' : current.damaged.length ? 'damaged' : null,
      );
    } catch {
      this.publish(this.snapshot.tasks, 'read');
    }
  };

  update = (change?: TaskChange) => {
    if (change) this.pending.push(change);
    let issue: StorageIssue = 'read';
    try {
      const current = readStored();
      const tasks = this.pending.reduce(applyChange, current.tasks);
      issue = 'write';
      const needsCompaction = this.pending.length > 0 || current.keys.length > 0;
      if (this.pending.length) {
        for (const raw of current.damaged) preserveDamaged(TASK_KEY, raw);
        this.lastStamp = Math.max(
          this.lastStamp + 1,
          Math.floor((performance.timeOrigin + performance.now()) * 1000),
        );
        const key = CHANGE_PREFIX + String(this.lastStamp).padStart(16, '0') + '.' + newId();
        localStorage.setItem(key, JSON.stringify(this.pending));
      }
      this.pending = [];
      this.publish(tasks, current.damaged.length ? 'damaged' : null);
      if (navigator.locks && needsCompaction) {
        void navigator.locks
          .request(TASK_KEY, () => this.compact())
          .catch(() => this.refresh());
      }
    } catch {
      this.publish(
        change ? applyChange(this.snapshot.tasks, change) : this.snapshot.tasks,
        issue,
      );
    }
  };

  private compact() {
    const current = readStored();
    if (!current.keys.length) return;
    for (const raw of current.damaged) preserveDamaged(TASK_KEY, raw);
    localStorage.setItem(TASK_KEY, JSON.stringify(current.tasks));
    for (const key of current.keys) localStorage.removeItem(key);
    this.refresh();
  }
}
