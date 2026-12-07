import type { Filter } from '../types/task';

const options = [
  ['all', 'Все'],
  ['active', 'Активные'],
  ['done', 'Готовые'],
] as const;

interface Props {
  value: Filter;
  counts: Record<Filter, number>;
  onChange: (value: Filter) => void;
}

export function TaskFilters({ value, counts, onChange }: Props) {
  return (
    <div className="filters" role="group" aria-label="Фильтр задач">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {text} <span className="filter-count">{counts[key]}</span>
        </button>
      ))}
    </div>
  );
}
