import { expect, test } from '@playwright/test';
import { cell, emptyCells, waitForSavedGame } from './helpers';

test('plays the daily challenge and shows it as completed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  await expect(page.getByText('Not started')).toBeVisible();
  await page.getByRole('button', { name: 'Play today’s puzzle' }).click();
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible({ timeout: 20_000 });

  const game = await waitForSavedGame(page);
  for (const index of emptyCells(game)) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByRole('heading', { name: 'Puzzle solved!' })).toBeVisible();

  await page.getByRole('button', { name: 'Home' }).click();
  await expect(page.getByRole('button', { name: /Daily challenge.*Done today/ })).toBeVisible();
  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  await expect(page.getByText(/Completed in/)).toBeVisible();
  await expect(page.getByText('1 day').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Come back tomorrow' })).toBeDisabled();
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
  await page.getByRole('button', { name: 'Pause' }).click();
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

  // Fill in all notes.
  await page.getByRole('button', { name: 'Fill in all notes' }).click();
  await expect(page.locator('.notes').first()).toBeVisible();
});
