import { expect, test } from '@playwright/test';
import { cell, emptyCells, readSavedGame, startGame, waitForSavedGame } from './helpers';

test('plays a full game to the results screen', async ({ page }) => {
  const game = await startGame(page);
  for (const index of emptyCells(game)) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByRole('heading', { name: 'Puzzle solved!' })).toBeVisible();
  await expect(page.getByText('Novice')).toBeVisible();
  // A clean first win unlocks two achievements.
  await expect(page.getByRole('heading', { name: 'Achievement unlocked' })).toBeVisible();
  await expect(page.getByText('First win')).toBeVisible();
  await expect(page.getByText('Flawless')).toBeVisible();
  expect(await readSavedGame(page)).toBeNull();
});

test('saves progress and continues after a reload', async ({ page }) => {
  const game = await startGame(page);
  const index = emptyCells(game)[0]!;
  const digit = game.puzzle.solution[index]!;
  await cell(page, index).click();
  await page.getByRole('button', { name: `Enter ${digit}` }).click();
  await expect(cell(page, index)).toHaveText(String(digit));
  await expect.poll(async () => (await readSavedGame(page))?.values[index]).toBe(digit);

  await page.reload();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(cell(page, index)).toHaveText(String(digit));
});

test('counts mistakes, supports notes and undo', async ({ page }) => {
  const game = await startGame(page);
  const index = emptyCells(game)[0]!;
  const answer = game.puzzle.solution[index]!;
  const wrong = (answer % 9) + 1;

  await cell(page, index).click();
  await page.keyboard.press('n');
  await page.keyboard.press(String(wrong));
  await expect(cell(page, index)).toHaveAccessibleName(new RegExp(`notes ${wrong}`));
  await page.keyboard.press('n');

  await page.keyboard.press(String(wrong));
  await expect(page.getByText('Mistakes: 1/3')).toBeVisible();
  await expect(cell(page, index)).toHaveAccessibleName(/wrong/);

  await page.keyboard.press('Control+z');
  await expect(cell(page, index)).toHaveAccessibleName(/empty, notes/);
  await expect(page.getByText('Mistakes: 1/3')).toBeVisible();
});

test('ends the game at the mistake limit', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('None allowed').click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  const game = await startGame(page);
  const index = emptyCells(game)[0]!;
  await cell(page, index).click();
  await page.keyboard.press(String((game.puzzle.solution[index]! % 9) + 1));
  await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible();
});

test('pauses, hides the board and quits', async ({ page }) => {
  await startGame(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.getByRole('button', { name: 'Quit game' }).click();
  await page.getByRole('button', { name: 'Quit game' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(await readSavedGame(page)).toBeNull();
});

test('uses a hint on the selected cell', async ({ page }) => {
  const game = await startGame(page);
  const index = emptyCells(game)[0]!;
  await cell(page, index).click();
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(cell(page, index)).toHaveText(String(game.puzzle.solution[index]));
  await expect(cell(page, index)).toHaveAccessibleName(/hint/);
  await waitForSavedGame(page);
});

test('explains why a hint goes where it does', async ({ page }) => {
  await startGame(page);
  // No cell selected: the hint picks the easiest next cell and says why.
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.locator('.cell.hint')).toHaveCount(1);
  await expect(
    page.getByText(/^(\d can only go here in this (box|row|column)\.|Only \d fits here)/),
  ).toBeVisible();
});
