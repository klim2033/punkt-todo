import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const input = (page: Page) => page.getByRole('textbox', { name: /^Новая задача/ });
async function add(page: Page, title: string) {
  await input(page).fill(title);
  await input(page).press('Enter');
}
const key = 'punkt.tasks.v1';

test('обязательные действия, перезагрузка и отмена @smoke', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Список пока пуст' })).toBeVisible();
  await input(page).fill('  Купить бумагу  ');
  await page.getByRole('button', { name: 'Добавить' }).dblclick();
  await expect(input(page)).toBeFocused();
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await add(page, 'Написать письмо');
  const box = page.getByRole('checkbox', { name: 'Купить бумагу' });
  await box.check();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '1 из 2');
  await page.reload();
  await expect(box).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Написать письмо' })).not.toBeChecked();
  await box.uncheck();
  await expect(box).not.toBeChecked();
  await page.getByRole('button', { name: 'Удалить «Купить бумагу»' }).click();
  await expect(box).toHaveCount(0);
  await page.getByRole('button', { name: 'Отменить', exact: true }).click();
  await expect(box).not.toBeChecked();
  await page.getByRole('button', { name: 'Удалить «Написать письмо»' }).click();
  await page.reload();
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  expect(consoleErrors).toEqual([]);
});

test('фильтры, пустые выборки и массовая очистка', async ({ page }) => {
  await page.goto('./');
  await add(page, 'Прогулка');
  await add(page, 'Чтение');
  await page.getByRole('button', { name: 'Готовые 0' }).click();
  await expect(page.getByRole('heading', { name: 'Пока нет готовых задач' })).toBeVisible();
  await page.getByRole('button', { name: 'Активные 2' }).click();
  for (const title of ['Прогулка', 'Чтение']) {
    const row = page.getByRole('checkbox', { name: title });
    await row.click();
    await expect(row).toHaveCount(0);
  }
  await expect(page.getByRole('heading', { name: 'Все задачи выполнены' })).toBeVisible();
  await page.getByRole('button', { name: 'Готовые 2' }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await page.getByRole('button', { name: 'Очистить готовые' }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Отменить', exact: true }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await expect(page.getByRole('checkbox').first()).toBeChecked();
});

test('пустой ввод, клавиатура и редактирование', async ({ page }) => {
  await page.goto('./');
  await expect(input(page)).toBeVisible();
  await page.keyboard.press('n');
  await expect(input(page)).toBeFocused();
  await input(page).fill('   ');
  await input(page).press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Введите название задачи');
  await add(page, 'Черновик');
  await input(page).press('Tab');
  await expect(page.getByRole('button', { name: 'Добавить' })).toBeFocused();
  await page.getByRole('button', { name: 'Редактировать «Черновик»' }).focus();
  await page.keyboard.press('Enter');
  const editor = page.getByRole('textbox', { name: 'Название задачи' });
  await expect(editor).toBeFocused();
  await editor.fill('n');
  await editor.press('Escape');
  await expect(page.getByRole('button', { name: 'Редактировать «Черновик»' })).toBeFocused();
  await page.keyboard.press('Enter');
  await editor.fill('Итог');
  await editor.press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Итог' })).toBeVisible();
  await page.getByRole('button', { name: 'Удалить «Итог»' }).focus();
  await page.keyboard.press('Enter');
  const undo = page.getByRole('button', { name: 'Отменить', exact: true });
  await expect(undo).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Итог' })).toBeFocused();
});

test('отмена доступна пять секунд после удаления', async ({ page }) => {
  await page.goto('./');
  await add(page, 'Срочно');
  await page.getByRole('button', { name: 'Удалить «Срочно»' }).click();
  const undo = page.getByRole('button', { name: 'Отменить', exact: true });
  await expect(undo).toBeVisible();
  await input(page).click();
  await expect(undo).toHaveCount(0, { timeout: 7500 });
  await page.reload();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});

test('несколько удалений можно отменить без потери новой задачи', async ({ page }) => {
  await page.goto('./');
  for (const name of ['Первая', 'Вторая', 'Третья']) await add(page, name);
  for (const name of ['Первая', 'Вторая'])
    await page.getByRole('button', { name: 'Удалить «' + name + '»' }).click();
  await add(page, 'Четвёртая');
  await page.getByRole('button', { name: 'Отменить', exact: true }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(4);
  await expect(page.getByRole('checkbox').first()).toHaveAccessibleName('Четвёртая');
});

test('тема хранится, обновления видны во второй вкладке', async ({ page, context }) => {
  await page.goto('./');
  const other = await context.newPage();
  await other.goto('./');
  await add(page, 'Общий список');
  await expect(other.getByRole('checkbox', { name: 'Общий список' })).toBeVisible();
  await other.getByRole('button', { name: 'Тёмная тема' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Тёмная тема' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('повреждённая запись переживает запуск и сохраняется отдельно после изменения', async ({
  page,
}) => {
  await page.goto('./');
  await page.evaluate((k) => localStorage.setItem(k, '{bad'), key);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('не удалось прочитать');
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe('{bad');
  await add(page, 'Новая запись');
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Новая запись' })).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k + '.recovery'), key)).toBe('{bad');
});

test('запрет LocalStorage оставляет список рабочим', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Denied', 'SecurityError');
      },
    }),
  );
  await page.goto('./');
  await expect(page.getByRole('alert')).toContainText('Хранилище браузера недоступно');
  await add(page, 'Без сохранения');
  await page.getByRole('checkbox').check();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
});

test('большой список позволяет редактировать и отметить последнюю строку', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('./');
  await page.evaluate((k) => {
    localStorage.setItem(
      k,
      JSON.stringify(
        Array.from({ length: 1000 }, (_, i) => ({
          id: String(i),
          title: 'Запись ' + i,
          completed: false,
          createdAt: i,
        })),
      ),
    );
  }, key);
  await page.reload();
  await expect(page.getByRole('checkbox')).toHaveCount(1000);
  await page.getByRole('checkbox', { name: 'Запись 0', exact: true }).check();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '1 из 1000');
  await page.getByRole('button', { name: 'Редактировать «Запись 0»', exact: true }).click();
  await page.getByRole('textbox', { name: 'Название задачи' }).fill('Последняя изменена');
  await page.getByRole('button', { name: 'Сохранить название' }).click();
  await expect(page.getByRole('checkbox', { name: 'Последняя изменена' })).toBeChecked();
});

for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
  test('перенос длинного названия и действия при ширине ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    await add(page, 'Я'.repeat(310));
    const box = page.getByRole('checkbox', { name: 'Я'.repeat(300), exact: true });
    await expect(box).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    for (const action of ['Редактировать', 'Удалить']) {
      const button = page.getByRole('button', { name: new RegExp('^' + action + ' «') });
      await expect(button).toBeVisible();
      if (width <= 390) {
        const smallestSide = await button.evaluate((el) =>
          Math.min(el.clientWidth, el.clientHeight),
        );
        expect(smallestSide).toBeGreaterThanOrEqual(44);
      }
    }
    await page.getByRole('button', { name: /^Редактировать «/ }).click();
    await expect(page.getByRole('textbox', { name: 'Название задачи' })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });
}

test('контрастность и семантика светлого и тёмного списка', async ({ page }) => {
  await page.goto('./');
  await add(page, 'Активное дело');
  await add(page, 'Готовое дело');
  await page.getByRole('checkbox', { name: 'Готовое дело' }).check();
  for (const theme of ['Светлая тема', 'Тёмная тема']) {
    await page.getByRole('button', { name: theme }).click();
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(result.violations).toEqual([]);
  }
});

test('уменьшенное движение сохраняет все состояния', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await add(page, 'Без анимации');
  const box = page.getByRole('checkbox');
  await box.check();
  await expect(box).toBeChecked();
  expect(
    await page.locator('.task-row').evaluate((el) => getComputedStyle(el).animationName),
  ).toBe('none');
});
