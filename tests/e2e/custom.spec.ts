import { expect, test } from '@playwright/test';
import { waitForSavedGame } from './helpers';

// A classic singles-only puzzle (0 = empty).
const PUZZLE = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';

test('enters a puzzle by pasting its digits', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Enter a puzzle' }).click();
  const field = page.getByRole('textbox');

  await field.fill('55' + PUZZLE.slice(2)); // two 5s in the first row
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(/repeated/);

  await field.fill(PUZZLE.match(/.{9}/g)!.join('\n'));
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const game = await waitForSavedGame(page);
  expect(game.puzzle.givens.join('')).toBe(PUZZLE);
  expect(game.source.kind).toBe('custom');
});

test('opens a shared puzzle link and shares the puzzle back', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      value: (data: ShareData) => {
        (window as unknown as { shared: ShareData }).shared = data;
        return Promise.resolve();
      },
    });
  });
  await page.goto(`/#puzzle=${PUZZLE}`);
  await expect(page.getByRole('heading', { name: 'Play a shared puzzle?' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Play' }).click();
  const game = await waitForSavedGame(page);
  expect(game.puzzle.givens.join('')).toBe(PUZZLE);
  expect(page.url()).not.toContain('#');

  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Share puzzle' }).click();
  const shared = await page.evaluate(() => (window as unknown as { shared: ShareData }).shared);
  expect(shared.url).toMatch(new RegExp(`#puzzle=${PUZZLE}$`));
});

test('rejects an invalid shared link', async ({ page }) => {
  await page.goto(`/#puzzle=${'0'.repeat(81)}`);
  await expect(page.getByText('This puzzle link is not valid.')).toBeVisible();
});

test('plays a "beat my time" link and challenges back', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      value: (data: ShareData) => {
        (window as unknown as { shared: ShareData }).shared = data;
        return Promise.resolve();
      },
    });
  });
  await page.goto(`/#puzzle=${PUZZLE}&time=3600`);
  await expect(page.getByText('Time to beat: 1:00:00.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Play' }).click();
  const game = await waitForSavedGame(page);
  expect(game.source).toEqual({ kind: 'custom', target: 3_600_000 });
  await expect(page.getByText('to beat 1:00:00')).toBeVisible();

  for (const [index, value] of [...PUZZLE].entries()) {
    if (value !== '0') continue;
    await page.locator(`[data-cell="${index}"]`).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByText(/^You beat the time by \d/)).toBeVisible();

  await page.getByRole('button', { name: 'Challenge a friend' }).click();
  const shared = await page.evaluate(() => (window as unknown as { shared: ShareData }).shared);
  expect(shared.url).toMatch(new RegExp(`#puzzle=${PUZZLE}&time=[0-9]+$`));
  expect(shared.text).toMatch(/^Can you beat my time of \d/);
});
