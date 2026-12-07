import { useId } from 'react';

const ticks = Array.from({ length: 24 }, (_, i) => (
  <rect key={i} x={i * 6} y="0" width="3" height="13" rx="1.5" />
));

export function TaskProgress({ done, total }: { done: number; total: number }) {
  const shape = useId();
  const clip = useId();
  const ratio = total ? done / total : 0;
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label="Выполнено задач"
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${done} из ${total}`}
    >
      <div className="progress-label" aria-hidden="true">
        <span>Выполнено</span>
        <strong>
          {done} <span>/</span> {total}
        </strong>
      </div>
      <svg
        viewBox="0 0 141 13"
        width="141"
        height="13"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <g id={shape}>{ticks}</g>
          <clipPath id={clip} clipPathUnits="objectBoundingBox">
            <rect
              className="progress-clip"
              width="1"
              height="1"
              style={{ transform: `scaleX(${ratio})` }}
            />
          </clipPath>
        </defs>
        <use href={`#${shape}`} fill="var(--progress-track)" />
        <use href={`#${shape}`} fill="var(--accent)" clipPath={`url(#${clip})`} />
      </svg>
    </div>
  );
}
