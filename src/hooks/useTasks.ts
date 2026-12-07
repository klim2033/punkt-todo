import { useEffect, useState, useSyncExternalStore } from 'react';
import { cleanTitle, type Task } from '../types/task';
import { CHANGE_PREFIX, TASK_KEY, TaskStore } from '../utils/storage';
import { newId } from '../utils/id';

export function useTasks() {
  const [store] = useState(() => new TaskStore());
  const { tasks, issue } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [removed, setRemoved] = useState<Task[]>([]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === TASK_KEY || event.key === null || event.key.startsWith(CHANGE_PREFIX))
        store.refresh();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [store]);

  function add(value: string) {
    const title = cleanTitle(value);
    if (!title) return false;
    const task = { id: newId(), title, completed: false, createdAt: Date.now() };
    store.update({ kind: 'add', tasks: [task] });
    return true;
  }

  function edit(id: string, value: string) {
    const title = cleanTitle(value);
    if (!title) return false;
    store.update({ kind: 'rename', id, title });
    return true;
  }

  function complete(id: string, completed: boolean) {
    store.update({ kind: 'complete', id, completed });
  }

  function remove(items: Task[]) {
    if (!items.length) return;
    store.update({ kind: 'remove', ids: items.map((task) => task.id) });
    setRemoved((previous) => [...previous, ...items]);
  }

  function undo() {
    store.update({ kind: 'add', tasks: removed });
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
