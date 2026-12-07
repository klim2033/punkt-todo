import { useEffect, useState, useSyncExternalStore } from 'react';
import { cleanTitle, newestFirst, type Task } from '../types/task';
import { TASK_KEY, TaskStore } from '../utils/storage';

function mergeTasks(current: Task[], added: Task[]) {
  const ids = new Set(current.map((task) => task.id));
  return [...current, ...added.filter((task) => !ids.has(task.id))].sort(newestFirst);
}

export function useTasks() {
  const [store] = useState(() => new TaskStore());
  const { tasks, issue } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [removed, setRemoved] = useState<Task[]>([]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === TASK_KEY || event.key === null) store.refresh();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [store]);

  function add(value: string) {
    const title = cleanTitle(value);
    if (!title) return false;
    const task = { id: crypto.randomUUID(), title, completed: false, createdAt: Date.now() };
    store.update((list) => mergeTasks(list, [task]));
    return true;
  }

  function edit(id: string, value: string) {
    const title = cleanTitle(value);
    if (!title) return false;
    store.update((list) => list.map((task) => (task.id === id ? { ...task, title } : task)));
    return true;
  }

  function complete(id: string, completed: boolean) {
    store.update((list) =>
      list.map((task) => (task.id === id ? { ...task, completed } : task)),
    );
  }

  function remove(items: Task[]) {
    if (!items.length) return;
    const ids = new Set(items.map((task) => task.id));
    store.update((list) => list.filter((task) => !ids.has(task.id)));
    setRemoved((previous) => [...previous, ...items]);
  }

  function undo() {
    store.update((list) => mergeTasks(list, removed));
    setRemoved([]);
  }

  return {
    tasks,
    issue,
    add,
    edit,
    complete,
    remove,
    undo,
    removed,
    clearUndo: setRemoved,
    retry: store.update,
  };
}
