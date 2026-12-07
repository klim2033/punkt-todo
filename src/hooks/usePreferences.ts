import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  PREFS_KEY,
  THEME_KEY,
  SHORTCUT_KEY,
  preserveDamaged,
  type StorageIssue,
} from '../utils/storage';

export type Theme = 'light' | 'dark';
interface Preferences {
  theme: Theme | null;
  shortcut: boolean;
}
const defaults: Preferences = { theme: null, shortcut: true };
const query = '(prefers-color-scheme: dark)';

function readLegacy(): { prefs: Preferences; damaged: boolean; raw: string | null } {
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

function read() {
  const legacy = readLegacy();
  const prefs = { ...legacy.prefs };
  const broken: { key: string; raw: string }[] = [];
  if (legacy.damaged && legacy.raw !== null) broken.push({ key: PREFS_KEY, raw: legacy.raw });
  const theme = localStorage.getItem(THEME_KEY);
  if (theme === 'light' || theme === 'dark') prefs.theme = theme;
  else if (theme !== null) broken.push({ key: THEME_KEY, raw: theme });
  const shortcut = localStorage.getItem(SHORTCUT_KEY);
  if (shortcut === 'true' || shortcut === 'false') prefs.shortcut = shortcut === 'true';
  else if (shortcut !== null) broken.push({ key: SHORTCUT_KEY, raw: shortcut });
  return { prefs, broken };
}

function initial() {
  try {
    const result = read();
    return { prefs: result.prefs, issue: result.broken.length ? ('damaged' as const) : null };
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
        (event.key === null || [PREFS_KEY, THEME_KEY, SHORTCUT_KEY].includes(event.key)) &&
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
      issue = 'write';
      for (const { key, raw } of current.broken) {
        preserveDamaged(key, raw);
        if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
      }
      if (pending.current.theme) localStorage.setItem(THEME_KEY, pending.current.theme);
      if (pending.current.shortcut !== undefined)
        localStorage.setItem(SHORTCUT_KEY, String(pending.current.shortcut));
      pending.current = {};
      setState(initial());
    } catch {
      const prefs = { ...state.prefs, ...pending.current };
      setState({ prefs, issue });
    }
  }

  return { theme, shortcut: state.prefs.shortcut, issue: state.issue, save };
}
