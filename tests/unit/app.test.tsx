import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { PREFS_KEY, THEME_KEY, TASK_KEY } from '../../src/utils/storage';

const input = () => screen.getByRole('textbox', { name: /^Новая задача/ });
const add = screen.queryByText.bind(screen);
const tasks = () => screen.queryAllByRole('checkbox');
async function enter(label: string) {
  const user = userEvent.setup();
  await user.type(input(), label + '{Enter}');
}

describe('Рабочий список', () => {
  it('запускается с пустым списком без записи данных', () => {
    render(<App />);
    expect(add('Список пока пуст')).toBeInTheDocument();
    expect(tasks()).toHaveLength(0);
    expect(localStorage.length).toBe(0);
  });

  it('создаёт кнопкой, обрезает пробелы, возвращает фокус и блокирует повторную отправку', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(input(), '  Забрать заказ  ');
    await user.dblClick(screen.getByRole('button', { name: 'Добавить' }));
    expect(tasks()).toHaveLength(1);
    expect(tasks()[0]).toHaveAccessibleName('Забрать заказ');
    expect(input()).toHaveValue('');
    expect(input()).toHaveFocus();
  });

  it('создаёт несколько задач по Enter с разными ID и датой', async () => {
    render(<App />);
    await enter('Первая');
    await enter('Вторая');
    const saved = JSON.parse(localStorage.getItem(TASK_KEY) ?? '[]');
    expect(saved).toHaveLength(2);
    expect(saved[0].id).not.toBe(saved[1].id);
    expect(saved[0].createdAt).toEqual(expect.any(Number));
  });

  it('отклоняет ввод из пробелов', async () => {
    render(<App />);
    await enter('   ');
    expect(tasks()).toHaveLength(0);
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Введите название');
  });

  it('переключает выполнение в обе стороны и хранит отметку после монтирования', async () => {
    const user = userEvent.setup();
    const app = render(<App />);
    await enter('Позвонить');
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    app.unmount();
    render(<App />);
    expect(screen.getByRole('checkbox')).toBeChecked();
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('валидирует редактирование, отменяет черновик и сохраняет новую версию', async () => {
    const user = userEvent.setup();
    render(<App />);
    await enter('План');
    await user.click(screen.getByRole('button', { name: 'Редактировать «План»' }));
    const editor = screen.getByRole('textbox', { name: 'Название задачи' });
    await user.clear(editor);
    await user.keyboard('{Enter}');
    expect(editor).toHaveAttribute('aria-invalid', 'true');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('checkbox', { name: 'План' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Редактировать «План»' }));
    await user.keyboard('Новый план{Enter}');
    expect(screen.getByRole('checkbox', { name: 'Новый план' })).toBeInTheDocument();
  });

  it('сразу сохраняет удаление и отменяет его', async () => {
    const user = userEvent.setup();
    render(<App />);
    await enter('Почта');
    await user.click(screen.getByRole('button', { name: 'Удалить «Почта»' }));
    expect(localStorage.getItem(TASK_KEY)).toBe('[]');
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(screen.getByRole('checkbox', { name: 'Почта' })).toBeInTheDocument();
  });

  it('сохраняет выбор темы', async () => {
    const user = userEvent.setup();
    const app = render(<App />);
    await user.click(screen.getByRole('button', { name: 'Тёмная тема' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    app.unmount();
    render(<App />);
    expect(screen.getByRole('button', { name: 'Тёмная тема' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('применяет прежние настройки и сохраняет независимое изменение', async () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ theme: 'dark', shortcut: false }));
    render(<App />);
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    await userEvent.click(screen.getByRole('button', { name: 'Светлая тема' }));
    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  it('показывает предупреждение и поддерживает работу при запрете чтения', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw Error('denied');
    });
    render(<App />);
    await enter('Локальное дело');
    expect(screen.getByRole('alert')).toHaveTextContent('Хранилище браузера недоступно');
    expect(tasks()).toHaveLength(1);
  });

  it('показывает ошибку записи и повторяет сохранение по кнопке', async () => {
    const user = userEvent.setup();
    render(<App />);
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Error('quota');
    });
    await enter('Важно');
    expect(screen.getByRole('alert')).toHaveTextContent('не смог сохранить');
    write.mockRestore();
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(localStorage.getItem(TASK_KEY)).toContain('Важно');
  });

  it('при создании из готовых показывает новую задачу', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /Готовые 0/ }));
    await enter('Новое дело');
    expect(tasks()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Все 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('не перехватывает клавишу N внутри редактора и при выключенной настройке', async () => {
    const user = userEvent.setup();
    render(<App />);
    await enter('Письмо');
    await user.click(screen.getByRole('button', { name: 'Редактировать «Письмо»' }));
    await user.keyboard('n');
    expect(screen.getByRole('textbox', { name: 'Название задачи' })).toHaveValue('n');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('switch', { name: /Быстрый ввод/ }));
    fireEvent.keyDown(document.body, { key: 'n', code: 'KeyN' });
    expect(input()).not.toHaveFocus();
  });
});
