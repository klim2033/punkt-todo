import { CheckCheck, ListFilter } from 'lucide-react';
import type { Filter } from '../types/task';

function EmptySheet() {
  return (
    <svg
      className="empty-sheet"
      width="72"
      height="68"
      viewBox="0 0 72 68"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="14"
        y="12"
        width="39"
        height="47"
        rx="5"
        transform="rotate(-9 14 12)"
        fill="var(--paper-back)"
        stroke="var(--paper-line)"
        strokeWidth="1.5"
      />
      <rect
        x="21"
        y="10"
        width="38"
        height="48"
        rx="5"
        fill="var(--surface)"
        stroke="var(--paper-ink)"
        strokeWidth="1.7"
      />
      <path d="M28 10v48" stroke="var(--paper-line)" strokeWidth="1.2" />
      <g stroke="var(--paper-ink)" strokeLinecap="round" strokeWidth="1.7">
        <path d="M34 23h17M34 32h14M34 41h9" />
      </g>
      <g fill="var(--accent)">
        <circle cx="24.5" cy="23" r="1.1" />
        <circle cx="24.5" cy="32" r="1.1" />
        <circle cx="24.5" cy="41" r="1.1" />
      </g>
    </svg>
  );
}

export function EmptyState({ filter, total }: { filter: Filter; total: number }) {
  const first = total === 0;
  const active = filter === 'active';
  const heading = first
    ? 'Список пока пуст'
    : active
      ? 'Все задачи выполнены'
      : 'Пока нет готовых задач';
  const detail = first
    ? 'Запишите первое дело в поле выше.'
    : active
      ? 'Завершённые дела ждут в разделе «Готовые».'
      : 'Отметьте галочкой дело, которое закончили.';
  return (
    <div className="empty-state">
      {first ? (
        <EmptySheet />
      ) : active ? (
        <CheckCheck className="empty-icon" aria-hidden="true" />
      ) : (
        <ListFilter className="empty-icon" aria-hidden="true" />
      )}
      <h2>{heading}</h2>
      <p>{detail}</p>
    </div>
  );
}
