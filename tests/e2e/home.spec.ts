import { expect, test } from '@playwright/test';
import { cell, emptyCells, readMeta, waitForSavedGame, writeStored } from './helpers';

test('shows the home screen in English by default', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Opendoku' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test.describe('with a Spanish device', () => {
  test.use({ locale: 'es-ES' });

  test('shows the home screen in Spanish', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Jugar' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  });
});

test('changes theme and language from settings and remembers them', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Dark', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByText('Español').click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();

  // The screen updates at once; saving finishes a moment later. Reload only after it.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<unknown>((resolve) => {
            const open = indexedDB.open('opendoku');
            open.onsuccess = () => {
              const get = open.result
                .transaction('settings')
                .objectStore('settings')
                .get('settings');
              get.onsuccess = () =>
                resolve((get.result as { locale?: string } | undefined)?.locale);
            };
          }),
      ),
    )
    .toBe('es');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Jugar' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('learns a technique with a worked example', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Learn techniques' }).click();
  await expect(page.getByRole('heading', { name: 'Learn techniques' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Extreme' })).toBeVisible();

  await page.getByText('X-Wing', { exact: true }).click();
  const board = page.getByRole('grid', { name: 'Example of X-Wing' });
  await expect(board).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^Removes \d from \d+ cells?\.$/)).toBeVisible();
  await expect(board.locator('.impossible:not(:empty)').first()).toBeVisible();
  await expect(board.locator('.cell.area')).toHaveCount(4);

  await page.getByText('hidden single', { exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Example of hidden single' })).toBeVisible();
  await expect(page.getByText(/^Place \d in the selected cell\.$/)).toBeVisible();

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Learn techniques' })).toBeVisible();
});

test('drills a technique and shows where hints were needed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Learn techniques' }).click();
  await page.getByText('naked single', { exact: true }).click();
  await page
    .locator('details[open]')
    .getByRole('button', { name: 'Practise with a puzzle' })
    .click();
  await expect(page.getByRole('heading', { name: 'Novice · Naked single' })).toBeVisible({
    timeout: 15_000,
  });
  const game = await waitForSavedGame(page);
  expect(game.source).toEqual({ kind: 'drill', technique: 'nakedSingle' });

  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.locator('.cell.hint')).toHaveCount(1);
  for (const index of emptyCells(game)) {
    if (await cell(page, index).evaluate((el) => el.classList.contains('hint'))) continue;
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByRole('heading', { name: 'Puzzle solved!' })).toBeVisible();

  await page.getByRole('button', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Statistics' }).click();
  const stuck = page.getByRole('region', { name: 'Where you get stuck' });
  await expect(stuck.getByRole('button')).toHaveCount(1);
  await expect(stuck.getByRole('button')).toHaveText(/1 hint/);
  await stuck.getByRole('button').click();
  await expect(page.getByRole('heading', { name: 'Learn techniques' })).toBeVisible();
  await expect(page.locator('details[open] .example')).toBeVisible({ timeout: 15_000 });
});

test('reminds to export a backup a month after the first game, until exported or dismissed', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  const reminder = page.getByText(/there is no recent backup/);
  await expect(reminder).toHaveCount(0);

  // A game finished 40 days ago, with no backup since.
  await page.evaluate(
    (finishedAt) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('opendoku');
        open.onsuccess = () => {
          const tx = open.result.transaction('records', 'readwrite');
          tx.objectStore('records').put({
            id: 'old',
            difficulty: 'easy',
            result: 'won',
            elapsedMs: 300_000,
            mistakes: 0,
            hintsUsed: 0,
            source: { kind: 'random' },
            finishedAt,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    new Date(Date.now() - 40 * 86_400_000).toISOString(),
  );
  await page.reload();
  await expect(reminder).toBeVisible();

  // "Not now" hides it for another month.
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(reminder).toHaveCount(0);
  await expect.poll(() => readMeta(page, 'backupReminderDismissedAt')).toBeTruthy();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect(reminder).toHaveCount(0);

  // Once due again, exporting from the card downloads a backup and hides it.
  await writeStored(page, 'meta', 'backupReminderDismissedAt', '2000-01-01T00:00:00.000Z');
  await page.reload();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
  await expect(reminder).toHaveCount(0);
  await expect.poll(() => readMeta(page, 'lastBackupAt')).toBeTruthy();
});
