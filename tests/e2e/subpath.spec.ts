import { expect, test } from '@playwright/test';
import { cell, emptyCells, readSavedGame, waitForSavedGame } from './helpers';

// Served by scripts/serve-subpath.mjs (see playwright.config.ts).
const URL = 'http://localhost:4174/sudoku/';

test('works under a sub-path, also offline', async ({ page, context }) => {
  const failed: string[] = [];
  page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));

  await page.goto(URL);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Novice/ }).click();
  const game = await waitForSavedGame(page);
  const index = emptyCells(game)[0]!;
  await cell(page, index).click();
  await page.keyboard.press(String(game.puzzle.solution[index]));
  await expect
    .poll(async () => (await readSavedGame(page))?.values[index])
    .toBe(game.puzzle.solution[index]);

  // The service worker is scoped to /sudoku/ and controls the page.
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(URL);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(cell(page, index)).toHaveText(String(game.puzzle.solution[index]));
  await context.setOffline(false);

  // Fonts, icons and the manifest all load from the sub-path.
  expect(failed).toEqual([]);
  const manifest = await page.evaluate(() =>
    document.querySelector('link[rel=manifest]')?.getAttribute('href'),
  );
  expect(manifest).toBe('./manifest.webmanifest');
});
