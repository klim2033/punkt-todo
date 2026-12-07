import { useId, useRef, useState, type RefObject, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { TITLE_LIMIT } from '../types/task';

interface Props {
  inputRef: RefObject<HTMLInputElement | null>;
  onAdd: (title: string) => boolean;
}

export function TaskInput({ inputRef, onAdd }: Props) {
  const id = useId();
  const sending = useRef(false);
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) {
      inputRef.current?.focus();
      return;
    }
    if (!onAdd(value)) {
      setInvalid(true);
      inputRef.current?.focus();
      return;
    }
    sending.current = true;
    queueMicrotask(() => {
      sending.current = false;
    });
    setValue('');
    setInvalid(false);
    inputRef.current?.focus();
  }

  return (
    <form className="composer" aria-label="Создание задачи" onSubmit={submit}>
      <label className="sr-only" htmlFor={id}>
        Новая задача. Что нужно сделать?
      </label>
      <div className="composer-field" data-invalid={invalid || undefined}>
        <input
          ref={inputRef}
          id={id}
          type="text"
          autoComplete="off"
          maxLength={TITLE_LIMIT}
          value={value}
          placeholder="Что нужно сделать?"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? id + '-error' : undefined}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.repeat || e.nativeEvent.isComposing))
              e.preventDefault();
          }}
          onChange={(e) => {
            setValue(e.target.value);
            setInvalid(false);
            sending.current = false;
          }}
        />
        <button
          className="add-button"
          type="submit"
          onClick={(e) => {
            if (e.detail > 1) {
              e.preventDefault();
              inputRef.current?.focus();
            }
          }}
        >
          <Plus aria-hidden="true" size={18} />
          <span>Добавить</span>
        </button>
      </div>
      {invalid && (
        <p className="form-error" id={id + '-error'} role="alert">
          Введите название задачи
        </p>
      )}
    </form>
  );
}
