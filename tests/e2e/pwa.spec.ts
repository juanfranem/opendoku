import { expect, test } from '@playwright/test';
import { cell, emptyCells, readSavedGame, startGame } from './helpers';

test('exposes an installable web app manifest', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'Opendoku', display: 'standalone' });
  expect(manifest.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true);
});

test('works offline after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service worker offline emulation is Chromium-only here');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Opendoku' })).toBeVisible();
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Easy/ }).click();
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible({ timeout: 15_000 });
});

test('exports, deletes and re-imports all data', async ({ page }) => {
  const game = await startGame(page);
  const index = emptyCells(game)[0]!;
  const digit = game.puzzle.solution[index]!;
  await cell(page, index).click();
  await page.keyboard.press(String(digit));
  await expect.poll(async () => (await readSavedGame(page))?.values[index]).toBe(digit);

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^opendoku-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backupPath = await download.path();

  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByText('All data deleted.')).toBeVisible();
  expect(await readSavedGame(page)).toBeNull();

  await page.locator('input[type="file"]').setInputFiles(backupPath);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Backup imported.')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(cell(page, index)).toHaveText(String(digit));
});

test('rejects a file that is not a backup', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ hello: 'world' })),
  });
  await expect(page.getByText('This file is not an Opendoku backup.')).toBeVisible();
});

test('shares the result as an image and text', async ({ page }) => {
  // Replace the native share sheet with a recorder.
  await page.addInitScript(() => {
    const calls: { text?: string; files: string[] }[] = [];
    Object.assign(window, { __shares: calls });
    navigator.canShare = () => true;
    navigator.share = async (data?: ShareData) => {
      calls.push({
        text: data?.text,
        files: (data?.files ?? []).map((f) => `${f.name}:${f.type}`),
      });
    };
  });
  const game = await startGame(page);
  for (const index of emptyCells(game)) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByRole('heading', { name: 'Puzzle solved!' })).toBeVisible();
  // The image card renders in the background; under load it can take a while,
  // and sharing before it is ready sends text only. Share until the image is in.
  await expect
    .poll(async () => {
      await page.getByRole('button', { name: 'Share' }).click();
      return page.evaluate(() => (window as unknown as { __shares: unknown[] }).__shares.at(-1));
    })
    .toEqual({
      text: expect.stringMatching(/^Opendoku · Novice · \d+:\d{2} · 0 mistakes · 0 hints$/),
      files: ['opendoku-result.png:image/png'],
    });

  // Watch the game again in fast motion, up to the solved board.
  const moves = emptyCells(game).length;
  await page.getByRole('button', { name: 'Watch replay' }).click();
  const replay = page.getByRole('dialog', { name: 'Replay' });
  await expect(replay.getByRole('grid', { name: 'Replay of the solved board' })).toBeVisible();
  await expect(replay.getByText(`Move ${moves} of ${moves}`)).toBeVisible({ timeout: 15_000 });
  await expect(replay.getByRole('button', { name: 'Play again' })).toBeEnabled();
  await replay.getByRole('button', { name: 'Close' }).click();
  await expect(replay).toBeHidden();
});
