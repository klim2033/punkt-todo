import { useEffect, useState } from 'react';

const formatter = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export function useToday() {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function sync() {
      const now = new Date();
      setToday(now);
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      clearTimeout(timer);
      timer = setTimeout(sync, midnight.getTime() - now.getTime() + 20);
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  const label = formatter.format(today);
  const iso = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');
  return { iso, label: label.charAt(0).toUpperCase() + label.slice(1) };
}
