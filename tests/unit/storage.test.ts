import { describe, expect, it, vi } from 'vitest';
import { decodeTasks, TASK_KEY, TaskStore } from '../../src/utils/storage';
import { cleanTitle, taskWord, type Task } from '../../src/types/task';

const task: Task = { id: 'one', title: 'Книга', createdAt: 123, completed: true };

describe('Чтение и сохранение', () => {
  it.each([null, '[]'])('пустое хранилище %s', (raw) => {
    expect(decodeTasks(raw)).toEqual({ tasks: [], damaged: false });
  });

  it.each(['{', '{}', 'true', 'null', '[null]', '[{"title":"A"}]'])(
    'распознаёт повреждения %s',
    (raw) => {
      expect(decodeTasks(raw)).toEqual({ tasks: [], damaged: true });
    },
  );

  it('сохраняет валидные записи из смешанного массива и игнорирует повторный ID', () => {
    expect(
      decodeTasks(
        JSON.stringify([
          task,
          { ...task, title: 'Вторая' },
          { ...task, id: 'x', completed: 1 },
        ]),
      ),
    ).toEqual({ tasks: [task], damaged: true });
  });

  it('запуск и повторное чтение сохраняют исходную запись дословно', () => {
    const raw = ' {broken';
    localStorage.setItem(TASK_KEY, raw);
    const store = new TaskStore();
    store.refresh();
    expect(store.getSnapshot().issue).toBe('damaged');
    expect(localStorage.getItem(TASK_KEY)).toBe(raw);
    expect(localStorage.length).toBe(1);
    store.update({ kind: 'add', tasks: [task] });
    expect(localStorage.getItem(TASK_KEY + '.recovery')).toBe(raw);
    expect(new TaskStore().getSnapshot()).toEqual({ tasks: [task], issue: null });
  });

  it('оставляет изменения в памяти при запрете чтения', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    const store = new TaskStore();
    store.update({ kind: 'add', tasks: [task] });
    expect(store.getSnapshot()).toEqual({ tasks: [task], issue: 'read' });
  });

  it('после ошибки записи совмещает незаписанные операции с данными другой вкладки', () => {
    const store = new TaskStore();
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    store.update({ kind: 'add', tasks: [task] });
    expect(store.getSnapshot().issue).toBe('write');
    write.mockRestore();
    const foreign = { ...task, id: 'other' };
    localStorage.setItem(TASK_KEY, JSON.stringify([foreign]));
    store.update();
    expect(store.getSnapshot()).toEqual({ tasks: [foreign, task], issue: null });
    expect(new TaskStore().getSnapshot().tasks).toHaveLength(2);
  });

  it('сохраняет повреждённый оригинал, даже когда для резервной копии не хватает места', () => {
    localStorage.setItem(TASK_KEY, '?');
    const store = new TaskStore();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    store.update({ kind: 'add', tasks: [task] });
    expect(localStorage.getItem(TASK_KEY)).toBe('?');
    expect(store.getSnapshot()).toEqual({ tasks: [task], issue: 'write' });
  });
});

it.each([
  [0, 'задач'],
  [1, 'задача'],
  [2, 'задачи'],
  [11, 'задач'],
  [24, 'задачи'],
  [111, 'задач'],
] as const)('склонение для %i', (n, word) => expect(taskWord(n)).toBe(word));
it('нормализует название и ограничивает длину', () => {
  expect(cleanTitle('  Дело  ')).toBe('Дело');
  expect(cleanTitle(' '.repeat(8))).toBe('');
  expect(cleanTitle('я'.repeat(310))).toHaveLength(300);
});
