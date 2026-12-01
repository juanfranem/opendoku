import { expect, test } from '@playwright/test';
import { cell, emptyCells, waitForSavedGame } from './helpers';

test('plays the daily challenge and shows it as completed', async ({ page }) => {
  // Record the shared text instead of opening the share sheet.
  await page.addInitScript(() => {
    navigator.canShare = () => false;
    navigator.share = async (data?: ShareData) => {
      Object.assign(window, { __shared: data?.text });
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  await expect(page.getByText('Not started').first()).toBeVisible();
  await page.getByRole('button', { name: 'Play today’s puzzle' }).click();
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible({ timeout: 20_000 });

  const game = await waitForSavedGame(page);
  for (const index of emptyCells(game)) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByRole('heading', { name: 'Puzzle solved!' })).toBeVisible();
  await page.getByRole('button', { name: 'Share' }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __shared?: string }).__shared))
    .toMatch(/^Opendoku · Daily #\d+ · ✅ \d+:\d{2} · 0 mistakes · 0 hints$/);

  await page.getByRole('button', { name: 'Home' }).click();
  await expect(page.getByRole('button', { name: /Daily challenge.*Done today/ })).toBeVisible();
  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  await expect(page.getByText(/Completed in/)).toBeVisible();
  await expect(page.getByText('1 day').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Come back tomorrow' })).toBeDisabled();
});

test('plays the weekly challenge, a harder puzzle in a rotating variant', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => false;
    navigator.share = async (data?: ShareData) => {
      Object.assign(window, { __shared: data?.text });
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  await expect(page.getByRole('heading', { name: /^Weekly challenge #\d+$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Play this week’s puzzle' }).click();
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible({ timeout: 20_000 });

  const game = await waitForSavedGame(page);
  expect(game.source.kind).toBe('weekly');
  for (const index of emptyCells(game)) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByRole('heading', { name: 'Puzzle solved!' })).toBeVisible();
  await page.getByRole('button', { name: 'Share' }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __shared?: string }).__shared))
    .toMatch(/^Opendoku · Weekly #\d+ · ✅ /);

  await page.getByRole('button', { name: 'Home' }).click();
  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  await expect(page.getByRole('button', { name: 'Come back next week' })).toBeDisabled();
  // The daily challenge is separate and still to play.
  await expect(page.getByRole('button', { name: 'Play today’s puzzle' })).toBeVisible();
});

test('replays a past daily challenge for practice without counting it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  // Last month always has past days, whatever today's date is.
  await page.getByRole('button', { name: 'Previous month' }).click();
  await page.locator('button.day').first().click();
  await expect(page.getByRole('heading', { name: /^Practise/ })).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).click();

  const game = await waitForSavedGame(page);
  expect(game.source.kind).toBe('dailyPractice');
  for (const index of emptyCells(game)) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByRole('heading', { name: 'Puzzle solved!' })).toBeVisible();

  await page.getByRole('button', { name: 'Home' }).click();
  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  await expect(page.getByText('0 days').first()).toBeVisible();
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.locator('.day.done')).toHaveCount(0);
});

test('daily puzzle is the same on every device for the same day', async ({ browser }) => {
  const givens: number[][] = [];
  for (let i = 0; i < 2; i++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: /^Daily challenge/ }).click();
    await page.getByRole('button', { name: 'Play today’s puzzle' }).click();
    givens.push((await waitForSavedGame(page)).puzzle.givens);
    await context.close();
  }
  expect(givens[0]).toEqual(givens[1]);
});

test('shows statistics after a finished game', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Statistics' }).click();
  await expect(page.getByText('No finished games yet.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Novice/ }).click();
  const game = await waitForSavedGame(page);
  for (const index of emptyCells(game)) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await page.getByRole('button', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Statistics' }).click();
  const played = page.locator('div', { has: page.getByText('Games played', { exact: true }) });
  await expect(played.getByText('1', { exact: true }).first()).toBeVisible();
  // Charts, with a table for screen readers.
  await expect(page.getByRole('figure', { name: 'Solve time, latest wins' })).toBeVisible();
  const weekly = page.getByRole('table', { name: 'Games per week' });
  await expect(weekly.getByRole('row')).toHaveCount(9); // header + 8 weeks
  await expect(weekly.getByRole('cell', { name: '1 game' })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: /Achievements/ })).toContainText('2 of 15');
  await page.getByText('Expert', { exact: true }).click();
  await expect(page.getByText('No finished games yet.', { exact: false })).toBeVisible();
});

test('applies accent colour and highlight settings', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Green', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'green');
  await page.getByRole('switch', { name: 'Highlight row, column and box' }).click();
  await expect(page.getByRole('switch', { name: 'Highlight row, column and box' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Easy/ }).click();
  const game = await waitForSavedGame(page);
  await cell(page, emptyCells(game)[0]!).click();
  await expect(page.locator('.cell.peer')).toHaveCount(0);
});

test('checks numbers at the end, confirms hints and opens settings from the pause menu', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('At the end', { exact: true }).click();
  await page.getByRole('switch', { name: 'Confirm before using a hint' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Easy/ }).click();
  const game = await waitForSavedGame(page);
  expect(game.rules.validation).toBe('onCompletion');

  // A wrong digit is neither shown nor counted.
  const [first, second] = emptyCells(game);
  const wrong = (game.puzzle.solution[first!]! % 9) + 1;
  await cell(page, first!).click();
  await page.keyboard.press(String(wrong));
  await expect(page.locator('.cell.wrong')).toHaveCount(0);
  await expect(page.getByText(/^Mistakes/)).toHaveCount(0);

  // Checking the board reveals it.
  await page.getByRole('button', { name: 'Tools' }).click();
  await page.getByRole('button', { name: 'Check board' }).click();
  await expect(page.getByText('1 number is wrong.')).toBeVisible();
  await expect(page.locator('.cell.wrong')).toHaveCount(1);

  // Hints ask first.
  await cell(page, second!).click();
  await page.getByRole('button', { name: 'Hint' }).click();
  await page.getByRole('button', { name: 'Use hint' }).click();
  await expect(page.locator('.cell.hint')).toHaveCount(1);

  // Settings from the pause menu return to the paused game.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();

  // Fill in all notes, from the Tools menu.
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.getByRole('button', { name: 'Tools' }).click();
  await page.getByRole('button', { name: 'Fill in all notes' }).click();
  await expect(page.locator('.notes').first()).toBeVisible();
});

test('plays sounds and vibrates when enabled', async ({ page }) => {
  // Record audio and vibration calls instead of producing them.
  await page.addInitScript(() => {
    const calls = { tones: 0, vibrations: [] as unknown[] };
    (window as unknown as { feedbackCalls: typeof calls }).feedbackCalls = calls;
    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value: (pattern: VibratePattern) => {
        calls.vibrations.push(pattern);
        return true;
      },
    });
    // Playwright's WebKit on Windows/Linux has no Web Audio; real Safari does.
    if (typeof AudioContext === 'undefined') return;
    const createOscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function (this: AudioContext) {
      calls.tones++;
      return createOscillator.call(this);
    };
  });
  const calls = () =>
    page.evaluate(
      () =>
        (window as unknown as { feedbackCalls: { tones: number; vibrations: unknown[] } })
          .feedbackCalls,
    );

  await page.goto('/');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Easy/ }).click();
  let game = await waitForSavedGame(page);
  const [first] = emptyCells(game);
  await cell(page, first!).click();
  await page.keyboard.press(String((game.puzzle.solution[first!]! % 9) + 1));
  // Sound is off by default; vibrate on mistakes is on.
  await expect.poll(calls).toEqual({ tones: 0, vibrations: [[40, 60, 40]] });

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: 'Sound', exact: true }).click();
  await expect(page.getByRole('switch', { name: 'Sound on mistakes' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  game = await waitForSavedGame(page);
  await cell(page, first!).click();
  await page.keyboard.press(String(game.puzzle.solution[first!]));
  if (await page.evaluate(() => typeof AudioContext !== 'undefined'))
    await expect.poll(async () => (await calls()).tones).toBeGreaterThan(0);
});

test('applies accessibility settings', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const root = page.locator('html');
  const targetMin = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--target-min'),
    );
  expect((await targetMin()).trim()).toBe('48px');

  await page
    .getByRole('group', { name: 'Number size' })
    .getByText('Large', { exact: true })
    .click();
  await page.getByRole('switch', { name: 'High contrast' }).click();
  await page.getByRole('switch', { name: 'Reduce motion' }).click();
  await page.getByRole('switch', { name: 'Larger buttons' }).click();

  await page.getByText('Soft', { exact: true }).click();

  await expect(root).toHaveAttribute('data-number-size', 'large');
  await expect(root).toHaveAttribute('data-board-style', 'soft');
  await expect(root).toHaveAttribute('data-contrast', 'high');
  await expect(root).toHaveAttribute('data-reduce-motion', '');
  expect((await targetMin()).trim()).toBe('56px');

  // Settings survive a reload.
  await page.reload();
  await expect(root).toHaveAttribute('data-contrast', 'high');
});
