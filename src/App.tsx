import { useEffect, useRef, useState } from 'react';
import { CalendarDays, CircleAlert, HardDrive, Trash2 } from 'lucide-react';
import { Header } from './components/Header';
import { TaskInput } from './components/TaskInput';
import { TaskProgress } from './components/TaskProgress';
import { TaskFilters } from './components/TaskFilters';
import { TaskItem } from './components/TaskItem';
import { EmptyState } from './components/EmptyState';
import { Toast } from './components/Toast';
import { useTasks } from './hooks/useTasks';
import { usePreferences } from './hooks/usePreferences';
import { useToday } from './hooks/useToday';
import { taskWord, type Task, type Filter } from './types/task';

export default function App() {
  const list = useTasks();
  const preferences = usePreferences();
  const today = useToday();
  const [filter, setFilter] = useState<Filter>('all');
  const inputRef = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const toastRegion = useRef<HTMLDivElement>(null);
  const [announcement, announce] = useState('');
  const done = list.tasks.filter((task) => task.completed).length;
  const active = list.tasks.length - done;
  const visible =
    filter === 'all'
      ? list.tasks
      : list.tasks.filter((task) => task.completed === (filter === 'done'));
  const word = taskWord(active);
  const issue = list.issue ?? preferences.issue;

  useEffect(() => {
    if (!preferences.shortcut) return;
    function keydown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        (event.key.toLowerCase() !== 'n' && event.code !== 'KeyN')
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest(
            'input:not([type="checkbox"]), textarea, select, [role="textbox"]',
          ))
      )
        return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [preferences.shortcut]);

  function focusRow(id?: string) {
    requestAnimationFrame(() => {
      const row =
        id &&
        panel.current?.querySelector<HTMLElement>(
          '[data-task-id="' + CSS.escape(id) + '"] input[type=checkbox]',
        );
      (row || inputRef.current)?.focus();
    });
  }

  function nextRow(excluded: Task[]) {
    const ids = new Set(excluded.map((task) => task.id));
    const i = visible.findIndex((task) => ids.has(task.id));
    return (
      visible.slice(i + 1).find((task) => !ids.has(task.id))?.id ??
      visible
        .slice(0, Math.max(i, 0))
        .reverse()
        .find((task) => !ids.has(task.id))?.id
    );
  }

  function remove(items: Task[]) {
    const keyboard = document.activeElement?.matches(':focus-visible');
    const next = nextRow(items);
    list.remove(items);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.current?.animate?.(
        [
          { opacity: 0.72, transform: 'translateY(2px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 140, easing: 'ease-out' },
      );
    }
    if (keyboard)
      requestAnimationFrame(() => toastRegion.current?.querySelector('button')?.focus());
    else focusRow(next);
  }

  function complete(task: Task, next: boolean) {
    list.complete(task.id, next);
    if (filter !== 'all') focusRow(nextRow([task]));
  }

  return (
    <>
      <Header theme={preferences.theme} onTheme={(theme) => preferences.save({ theme })} />
      <main className="workspace">
        <div className="overview">
          <div>
            <h1>Мои задачи</h1>
            <div className="today">
              <CalendarDays size={15} aria-hidden="true" />
              <time dateTime={today.iso}>{today.label}</time>
            </div>
          </div>
          <TaskProgress done={done} total={list.tasks.length} />
        </div>
        {issue && (
          <div className="storage-warning" role="alert">
            <CircleAlert size={18} aria-hidden="true" />
            <p>
              {issue === 'damaged'
                ? 'Часть данных не удалось прочитать. Исправные записи доступны, исходные данные сохранены.'
                : issue === 'write'
                  ? 'Браузер не смог сохранить изменения. Пока они доступны в этой вкладке.'
                  : 'Хранилище браузера недоступно. Пока изменения остаются в этой вкладке.'}
            </p>
            {issue !== 'damaged' && (
              <button
                type="button"
                onClick={() => {
                  list.retry();
                  preferences.save();
                }}
              >
                Повторить
              </button>
            )}
          </div>
        )}
        <TaskInput
          inputRef={inputRef}
          onAdd={(value) => {
            if (!list.add(value)) return false;
            if (filter === 'done') setFilter('all');
            announce('Добавлена задача «' + value.trim() + '»');
            return true;
          }}
        />
        <section className="sheet" aria-label="Список задач">
          <TaskFilters
            value={filter}
            counts={{ all: list.tasks.length, active, done }}
            onChange={setFilter}
          />
          <div className="list-body" ref={panel}>
            {visible.length ? (
              <ul className="task-list" key={filter}>
                {visible.map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    onEdit={list.edit}
                    onComplete={complete}
                    onRemove={(item) => remove([item])}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState filter={filter} total={list.tasks.length} />
            )}
          </div>
          <footer className="list-footer">
            <span>
              {word === 'задача' ? 'Осталась' : 'Осталось'} <strong>{active}</strong> {word}
            </span>
            <button
              type="button"
              className="clear-button"
              disabled={!done}
              onClick={() => remove(list.tasks.filter((task) => task.completed))}
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>Очистить готовые</span>
            </button>
          </footer>
        </section>
        <div className="workspace-notes">
          <span className="local-note">
            <HardDrive size={15} aria-hidden="true" />
            Данные в этом браузере
          </span>
          <button
            type="button"
            className="shortcut-option"
            role="switch"
            aria-checked={preferences.shortcut}
            aria-description="Переводит фокус в поле новой задачи"
            title={
              preferences.shortcut
                ? 'Отключить быстрый переход к вводу по N'
                : 'Включить быстрый переход к вводу по N'
            }
            onClick={() => preferences.save({ shortcut: !preferences.shortcut })}
          >
            <span>Быстрый ввод</span>
            <kbd>N</kbd>
            <span className="mini-switch" aria-hidden="true" />
          </button>
        </div>
        <div className="sr-only" role="status">
          {announcement}
        </div>
      </main>
      <div ref={toastRegion} className="toast-region">
        {list.removed.length > 0 && (
          <Toast
            key={list.removed.length}
            count={list.removed.length}
            onExpire={() => list.clearUndo([])}
            onUndo={() => {
              const restored = list.removed.find(
                (task) => filter === 'all' || task.completed === (filter === 'done'),
              );
              list.undo();
              announce('Удаление отменено');
              focusRow(restored?.id);
            }}
          />
        )}
      </div>
    </>
  );
}
