import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { TITLE_LIMIT, type Task } from '../types/task';

interface Props {
  task: Task;
  onComplete: (task: Task, next: boolean) => void;
  onEdit: (id: string, value: string) => boolean;
  onRemove: (task: Task) => void;
}

export function TaskItem({ task, onComplete, onEdit, onRemove }: Props) {
  const errorId = useId();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  useLayoutEffect(() => {
    if (editing) {
      editor.current?.focus();
      editor.current?.select();
    } else if (returnFocus.current) {
      editButton.current?.focus();
      returnFocus.current = false;
    }
  }, [editing]);

  function finish() {
    returnFocus.current = true;
    setEditing(false);
  }
  function save() {
    if (onEdit(task.id, value)) finish();
    else {
      setInvalid(true);
      editor.current?.focus();
    }
  }

  return (
    <li
      className="task-row"
      data-task-id={task.id}
      data-completed={task.completed}
      data-editing={editing}
    >
      <label className="check-target">
        <input
          className="task-checkbox"
          type="checkbox"
          checked={task.completed}
          aria-label={task.title}
          onChange={(e) => onComplete(task, e.target.checked)}
        />
        <span className="check-box" aria-hidden="true">
          <Check size={14} strokeWidth={2.6} />
        </span>
      </label>
      {editing ? (
        <div className="editor-wrap">
          <textarea
            ref={editor}
            rows={2}
            className="editor"
            aria-label="Название задачи"
            maxLength={TITLE_LIMIT}
            value={value}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(e) => {
              setValue(e.target.value);
              setInvalid(false);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Escape') {
                e.preventDefault();
                finish();
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                save();
              }
            }}
          />
          {invalid && (
            <p className="form-error" role="alert" id={errorId}>
              Введите название задачи
            </p>
          )}
        </div>
      ) : (
        <span className="task-title" dir="auto">
          {task.title}
        </span>
      )}
      <div className="row-actions">
        {editing ? (
          <>
            <button
              type="button"
              className="icon-button save-button"
              aria-label="Сохранить название"
              title="Сохранить название"
              onClick={save}
            >
              <Check />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Отменить редактирование"
              title="Отменить редактирование"
              onClick={finish}
            >
              <X />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="icon-button"
              ref={editButton}
              aria-label={'Редактировать «' + task.title + '»'}
              title="Редактировать"
              onClick={() => {
                setValue(task.title);
                setInvalid(false);
                setEditing(true);
              }}
            >
              <Pencil />
            </button>
            <button
              type="button"
              className="icon-button delete-button"
              aria-label={'Удалить «' + task.title + '»'}
              title="Удалить"
              onClick={() => onRemove(task)}
            >
              <Trash2 />
            </button>
          </>
        )}
      </div>
    </li>
  );
}
