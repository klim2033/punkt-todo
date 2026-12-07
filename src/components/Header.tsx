import { Moon, Sun } from 'lucide-react';
import type { Theme } from '../hooks/usePreferences';

interface Props {
  theme: Theme;
  onTheme: (theme: Theme) => void;
}

export function Header({ theme, onTheme }: Props) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="brand" aria-label="Пункт.">
          <img width="30" height="30" src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" />
          <span>
            пункт<span className="brand-period">.</span>
          </span>
        </div>
        <div className="theme-switch" role="group" aria-label="Тема оформления">
          {(['light', 'dark'] as const).map((value) => {
            const label = value === 'light' ? 'Светлая тема' : 'Тёмная тема';
            const Icon = value === 'light' ? Sun : Moon;
            return (
              <button
                type="button"
                key={value}
                aria-pressed={theme === value}
                aria-label={label}
                title={label}
                onClick={() => onTheme(value)}
              >
                <Icon size={17} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
