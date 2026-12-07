import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { PREFS_KEY, preserveDamaged, type StorageIssue } from '../utils/storage';

export type Theme = 'light' | 'dark';
interface Preferences {
  theme: Theme | null;
  shortcut: boolean;
}
const defaults: Preferences = { theme: null, shortcut: true };
const query = '(prefers-color-scheme: dark)';

function read(): { prefs: Preferences; damaged: boolean; raw: string | null } {
  const raw = localStorage.getItem(PREFS_KEY);
  if (raw === null) return { prefs: defaults, damaged: false, raw };
  try {
    const value: unknown = JSON.parse(raw);
    if (
      value &&
      typeof value === 'object' &&
      'theme' in value &&
      'shortcut' in value &&
      (value.theme === null || value.theme === 'light' || value.theme === 'dark') &&
      typeof value.shortcut === 'boolean'
    ) {
      return { prefs: { theme: value.theme, shortcut: value.shortcut }, damaged: false, raw };
    }
  } catch {
    /* The original value is preserved on the first successful change. */
  }
  return { prefs: defaults, damaged: true, raw };
}

function initial() {
  try {
    const result = read();
    return { prefs: result.prefs, issue: result.damaged ? ('damaged' as const) : null };
  } catch {
    return { prefs: defaults, issue: 'read' as const };
  }
}

function listenToSystem(update: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', update);
  return () => media.removeEventListener('change', update);
}

export function usePreferences() {
  const [state, setState] = useState<{ prefs: Preferences; issue: StorageIssue | null }>(
    initial,
  );
  const pending = useRef<Partial<Preferences>>({});
  const prefersDark = useSyncExternalStore(
    listenToSystem,
    () => window.matchMedia(query).matches,
  );
  const theme = state.prefs.theme ?? (prefersDark ? 'dark' : 'light');

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (
        (event.key === PREFS_KEY || event.key === null) &&
        !Object.keys(pending.current).length
      )
        setState(initial());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function save(patch: Partial<Preferences> = {}) {
    pending.current = { ...pending.current, ...patch };
    if (!Object.keys(pending.current).length) {
      setState(initial());
      return;
    }
    let issue: StorageIssue = 'read';
    try {
      const current = read();
      const prefs = { ...current.prefs, ...pending.current };
      issue = 'write';
      if (current.damaged && current.raw !== null) preserveDamaged(PREFS_KEY, current.raw);
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      pending.current = {};
      setState({ prefs, issue: null });
    } catch {
      const prefs = { ...state.prefs, ...pending.current };
      setState({ prefs, issue });
    }
  }

  return { theme, shortcut: state.prefs.shortcut, issue: state.issue, save };
}
