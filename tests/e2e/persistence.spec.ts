import { expect, test } from '@playwright/test';

test('разные вкладки независимо сохраняют тему и горячую клавишу', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await Promise.all([page.goto('./'), other.goto('./')]);
  await Promise.all([
    page.getByRole('button', { name: 'Тёмная тема' }).click(),
    other.getByRole('switch', { name: 'Быстрый ввод N' }).click(),
  ]);
  await Promise.all([page.reload(), other.reload()]);
  await expect(page.getByRole('switch')).not.toBeChecked();
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('мобильные действия доступны касанием без наведения', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  try {
    await page.goto('./');
    await page.getByRole('textbox', { name: /^Новая задача/ }).fill('Прогулка');
    await page.getByRole('button', { name: 'Добавить' }).tap();
    await page.getByRole('button', { name: 'Редактировать «Прогулка»' }).tap();
    await page.getByRole('textbox', { name: 'Название задачи' }).fill('Парк');
    await page.getByRole('button', { name: 'Сохранить название' }).tap();
    await page.getByRole('button', { name: 'Удалить «Парк»' }).tap();
    await page.getByRole('button', { name: 'Отменить', exact: true }).tap();
    await expect(page.getByRole('checkbox', { name: 'Парк' })).toBeVisible();
  } finally {
    await page.close();
  }
});

test('две вкладки сохраняют одновременно, в том числе при перезагрузке до обновления снимка', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  const holder = await context.newPage();
  await Promise.all([page.goto('./'), other.goto('./'), holder.goto('./')]);
  await holder.evaluate(
    () =>
      new Promise<void>((ready) => {
        void navigator.locks.request('punkt.tasks.v1', () => {
          ready();
          return new Promise<void>(() => {});
        });
      }),
  );
  for (let round = 0; round < 4; round++) {
    await Promise.all(
      [page, other].map(async (tab, i) => {
        const input = tab.getByRole('textbox', { name: /^Новая задача/ });
        await input.fill('Дело ' + round + ' из вкладки ' + i);
        await input.press('Enter');
      }),
    );
  }
  await page.reload();
  await expect(page.getByRole('checkbox')).toHaveCount(8);
  await holder.close();
  await page.getByRole('checkbox').first().check();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('punkt.tasks.v1') ?? '[]').length),
    )
    .toBe(8);
  await other.reload();
  await expect(other.getByRole('checkbox')).toHaveCount(8);
  await expect(other.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '1 из 8');
});

test('без Web Locks и randomUUID задачи сохраняются и восстанавливаются', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined });
  });
  await page.goto('./');
  const input = page.getByRole('textbox', { name: /^Новая задача/ });
  await input.fill('С телефона');
  await input.press('Enter');
  await page.getByRole('checkbox', { name: 'С телефона' }).check();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'С телефона' })).toBeChecked();
});

test('тысячный список и дробь прогресса помещаются на узком экране', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem(
      'punkt.tasks.v1',
      JSON.stringify(
        Array.from({ length: 1000 }, (_, i) => ({
          id: String(i),
          title: 'Запись ' + i,
          completed: i % 2 === 0,
          createdAt: i,
        })),
      ),
    );
  });
  await page.reload();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '500 из 1000');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    320,
  );
});
