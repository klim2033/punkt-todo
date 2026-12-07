import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const output = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
const baseURL = process.env.PUNKT_URL ?? 'http://127.0.0.1:5173/';
const examples = [
  'Разобрать заметки после встречи',
  'Отправить макет на согласование',
  'Забрать заказ из мастерской',
  'Прочитать главу перед сном',
  'Вернуть книги в библиотеку',
];
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [device, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: device === 'mobile',
      colorScheme: 'light',
      reducedMotion: 'reduce',
      locale: 'ru-RU',
      timezoneId: 'Europe/Moscow',
    });
    const date = Date.parse('2026-12-07T09:00:00Z');
    await page.clock.setFixedTime(new Date(date));
    await page.goto(baseURL);
    await page.getByRole('heading', { name: 'Мои задачи' }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    async function shoot(state) {
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });
      await page.screenshot({
        path: output + '/' + device + '-' + state + '.png',
        animations: 'disabled',
        fullPage: true,
      });
    }
    await shoot('empty-light');
    await page.getByRole('button', { name: 'Тёмная тема' }).click();
    await shoot('empty-dark');
    await page.getByRole('button', { name: 'Светлая тема' }).click();
    const input = page.getByRole('textbox', { name: /^Новая задача/ });
    for (const [index, title] of [...examples].reverse().entries()) {
      await page.clock.setFixedTime(new Date(date + (index + 1) * 60000));
      await input.fill(title);
      await input.press('Enter');
    }
    for (const title of [examples[2], examples[4]])
      await page.getByRole('checkbox', { name: title }).check();
    await shoot('list-light');
    await page.getByRole('button', { name: 'Тёмная тема' }).click();
    await shoot('list-dark');
    await page.getByRole('button', { name: 'Светлая тема' }).click();
    for (const box of await page.getByRole('checkbox').all()) await box.check();
    await shoot('done-light');
    await page.getByRole('button', { name: 'Тёмная тема' }).click();
    await shoot('done-dark');
    await page.close();
  }
} finally {
  await browser.close();
}
