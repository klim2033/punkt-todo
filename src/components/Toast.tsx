import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { taskWord } from '../types/task';

interface Props {
  count: number;
  onUndo: () => void;
  onExpire: () => void;
}

// Remount for each new deletion batch. Keyboard focus and hover pause the time left.
export function Toast({ count, onUndo, onExpire }: Props) {
  const remaining = useRef(5000);
  const expire = useRef(onExpire);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);
  useEffect(() => {
    if (hover || focus) return;
    const start = performance.now();
    const timer = window.setTimeout(() => expire.current(), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= performance.now() - start;
    };
  }, [focus, hover]);

  return (
    <div
      className="toast"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      }}
    >
      <span role="status">
        {count === 1 ? 'Задача удалена' : `Удалено: ${count} ${taskWord(count)}`}
      </span>
      <button type="button" onClick={onUndo}>
        <Undo2 size={16} aria-hidden="true" />
        Отменить
      </button>
    </div>
  );
}
