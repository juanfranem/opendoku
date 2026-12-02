import { expect, test } from '@playwright/test';
import {
  cell,
  emptyCells,
  readMeta,
  readSavedGame,
  readSavedGames,
  readStored,
  startGame,
  waitForSavedGame,
  writeStored,
} from './helpers';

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

test('number first: picks a digit on the pad, then fills tapped cells', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Number first', { exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  const game = await startGame(page);
  const empty = emptyCells(game);
  // A digit with at least three empty cells, so placing two does not complete it
  // (a completed key is renamed "…, completed").
  const placesOf = (d: number) => empty.filter((i) => game.puzzle.solution[i] === d).length;
  const digit = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => placesOf(d) >= 3)!;
  const targets = empty.filter((i) => game.puzzle.solution[i] === digit).slice(0, 2);
  const given = game.puzzle.givens.findIndex((v) => v !== 0);
  const other = empty.find((i) => game.puzzle.solution[i] !== digit)!;
  const key = page.getByRole('button', { name: `Pick ${digit}` });

  // The pad works with no cell selected; the picked key stays pressed.
  await key.click();
  await expect(key).toHaveAttribute('aria-pressed', 'true');
  for (const index of targets) {
    await cell(page, index).click();
    await expect(cell(page, index)).toHaveText(String(digit));
  }
  // Givens are only selected.
  await cell(page, given).click();
  await expect(cell(page, given)).toHaveText(String(game.puzzle.givens[given]));

  // Tapping the key again releases it: cells are only selected.
  await key.click();
  await expect(key).toHaveAttribute('aria-pressed', 'false');
  await cell(page, other).click();
  await expect(cell(page, other)).toHaveAccessibleName(/empty/);
  await expect.poll(async () => (await readSavedGame(page))?.values[targets[0]!]).toBe(digit);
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

test('step-by-step hints point the way before placing the digit', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Step by step', { exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await startGame(page);
  const hintButton = page.getByRole('button', { name: 'Hint' });
  const area = page.locator('.cell.area');
  await hintButton.click();
  await expect(page.getByText(/^(Look at this|Which number|Only one number)/)).toBeVisible();
  await expect(page.locator('.cell.hint')).toHaveCount(0);

  // A hidden single starts by pointing at its box, row or column.
  if ((await area.count()) > 0) {
    await expect(area).toHaveCount(9);
    await expect(page.getByText(/^Look at this (box|row|column)\./)).toBeVisible();
    await hintButton.click();
    await expect(area).toHaveCount(0);
  }
  await expect(
    page.getByText(/^(Which number can only go here|Only one number fits in this cell)/),
  ).toBeVisible();
  await expect(page.locator('.cell.selected')).toHaveCount(1);
  await expect(page.locator('.cell.hint')).toHaveCount(0);

  // Only the last step places the digit and uses a hint.
  await hintButton.click();
  await expect(page.locator('.cell.hint.selected')).toHaveCount(1);
  await expect
    .poll(async () => (await readSavedGame(page))?.values.filter((v) => v).length)
    .toBeGreaterThan(0);
});

test('checks notes from the pause menu until the next move', async ({ page }) => {
  const game = await startGame(page);
  const index = emptyCells(game)[0]!;
  const row = Math.floor(index / 9);
  // A digit already given in the same row, which is never the answer.
  const repeated = game.puzzle.givens.slice(row * 9, row * 9 + 9).find((v) => v !== 0)!;

  await cell(page, index).click();
  await page.keyboard.press(`Shift+${repeated}`);
  await page.getByRole('button', { name: 'Tools' }).click();
  await page.getByRole('button', { name: 'Check notes' }).click();

  await expect(page.getByText(/1 note repeats a number/)).toBeVisible();
  await expect(page.getByText(/1 cell is missing its right number/)).toBeVisible();
  await expect(cell(page, index)).toHaveAccessibleName(
    new RegExp(`impossible notes ${repeated}, right number missing`),
  );

  // The next move clears the marks (tap the cell first: the Tools menu may still be closing).
  await cell(page, index).click();
  await page.keyboard.press(`Shift+${game.puzzle.solution[index]}`);
  await expect(cell(page, index)).not.toHaveAccessibleName(/impossible|missing/);
});

test('toggles a note in several cells selected by dragging or Shift+arrows', async ({ page }) => {
  const game = await startGame(page);
  const empty = emptyCells(game);
  const row = Math.floor(empty[0]! / 9);
  const inRow = empty.filter((c) => Math.floor(c / 9) === row);

  // Drag along the whole row: every empty cell in it gets the note, as one move.
  const first = (await cell(page, row * 9).boundingBox())!;
  const last = (await cell(page, row * 9 + 8).boundingBox())!;
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(last.x + last.width / 2, last.y + last.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('.board [aria-selected="true"]')).toHaveCount(9);
  await page.keyboard.press('5');
  for (const c of inRow) await expect(cell(page, c)).toHaveAccessibleName(/notes 5$/);
  await page.getByRole('button', { name: 'Undo' }).click();
  for (const c of inRow) await expect(cell(page, c)).not.toHaveAccessibleName(/notes/);

  // Shift+arrow adds the next cell; a plain tap goes back to one cell.
  const pair = empty.find((c) => c % 9 !== 8 && empty.includes(c + 1))!;
  await cell(page, pair).click();
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('7');
  await expect(cell(page, pair)).toHaveAccessibleName(/notes 7$/);
  await expect(cell(page, pair + 1)).toHaveAccessibleName(/notes 7$/);
  await cell(page, pair).click();
  await expect(page.locator('.board [aria-selected="true"]')).toHaveCount(1);
});

test('prints a clean sheet with the givens only', async ({ page }) => {
  const game = await startGame(page);
  const index = emptyCells(game)[0]!;
  await cell(page, index).click();
  await page.keyboard.press(String(game.puzzle.solution[index]));

  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => void (window as unknown as { printed: number }).printed++;
  });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Print puzzle' }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('.print-sheet');
  await expect(sheet).toBeVisible();
  await expect(page.locator('.game')).toBeHidden();
  await expect(page.getByRole('dialog')).toBeHidden();
  const printed = await sheet.locator('td').allInnerTexts();
  expect(printed.map((v) => Number(v.trim() || 0))).toEqual(game.puzzle.givens);
});

test('keeps three puzzles ready per difficulty and reads the older single-puzzle cache', async ({
  page,
}) => {
  await startGame(page);
  type Cached = { givens: number[] }[];
  const cached = () => readStored(page, 'puzzleCache', 'novice') as Promise<Cached | undefined>;
  await expect.poll(async () => (await cached())?.length, { timeout: 30_000 }).toBe(3);

  // A cache written before v0.22 held one puzzle, not a list: the next game still uses it.
  const older = (await cached())![1]!;
  await writeStored(page, 'puzzleCache', 'novice', older);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Quit game' }).click();
  await page.getByRole('button', { name: 'Quit game' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  const game = await startGame(page);
  expect(game.puzzle.givens).toEqual(older.givens);
  await expect.poll(async () => (await cached())?.length, { timeout: 30_000 }).toBe(3);
});

test('hides the timer while playing when the setting is off', async ({ page }) => {
  await startGame(page);
  const time = page.locator('.info .time');
  await expect(time).toBeVisible();

  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: 'Show the timer' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(time).toHaveCount(0);
  await expect(page.getByRole('progressbar', { name: 'Progress' })).toBeVisible();
});

test('writes corner and centre notes with that note style', async ({ page }) => {
  const game = await startGame(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Corner and centre', { exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Resume' }).click();

  const [index] = emptyCells(game);
  await cell(page, index!).click();
  const notes = page.getByRole('button', { name: /^(Notes|Centre|Corner)$/ });
  await notes.click();
  await expect(notes).toHaveAccessibleName('Centre');
  await page.keyboard.press('1');
  await notes.click();
  await expect(notes).toHaveAccessibleName('Corner');
  await page.keyboard.press('2');
  // Shift + digit writes a corner note whatever the mode.
  await page.keyboard.press('Shift+Digit3');
  await expect(cell(page, index!)).toHaveAttribute(
    'aria-label',
    /corner notes 2 3, centre notes 1/,
  );
  await expect(cell(page, index!).locator('.corner-notes')).toBeVisible();
  await notes.click();
  await expect(notes).toHaveAccessibleName('Notes');
  await expect(notes).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: 'Erase' }).click();
  await expect(cell(page, index!)).not.toHaveAttribute('aria-label', /notes/);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(cell(page, index!)).toHaveAttribute('aria-label', /corner notes 2 3/);
});

test('marks cells with colours that survive a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: 'Cell colours' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  const game = await startGame(page);
  const index = emptyCells(game)[0]!;
  await cell(page, index).click();
  await page.getByRole('button', { name: 'Colour', exact: true }).click();
  await expect(cell(page, index)).toHaveAccessibleName(/colour A$/);
  await page.keyboard.press('c');
  await expect(cell(page, index)).toHaveAccessibleName(/colour B$/);

  await expect
    .poll(async () => ((await readSavedGame(page)) as { colors?: number[] })?.colors?.[index])
    .toBe(2);
  await page.reload();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(cell(page, index)).toHaveAccessibleName(/colour B$/);

  await page.getByRole('button', { name: 'Tools' }).click();
  await page.getByRole('button', { name: 'Clear colours' }).click();
  await expect(cell(page, index)).not.toHaveAccessibleName(/colour/);
});

test('plays a 6 × 6 puzzle that is not recorded in statistics', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^(Play|New game)$/ }).click();
  await page.getByText('6 × 6', { exact: true }).click();
  await expect(page.locator('.level')).toHaveCount(3);
  await page.getByRole('button', { name: /^Novice/ }).click();
  await expect(page.getByRole('heading', { name: 'Novice · 6 × 6' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.locator('[data-cell]')).toHaveCount(36);
  await expect(page.locator('.pad .key')).toHaveCount(6);

  const game = await waitForSavedGame(page);
  // Digits beyond 6 do nothing.
  const first = emptyCells(game)[0]!;
  await cell(page, first).click();
  await page.keyboard.press('7');
  await expect(cell(page, first)).toHaveAccessibleName(/empty/);

  for (const index of emptyCells(game)) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await expect(page.getByRole('heading', { name: 'Puzzle solved!' })).toBeVisible();
  const records = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open('opendoku');
        open.onsuccess = () => {
          const request = open.result.transaction('records').objectStore('records').count();
          request.onsuccess = () => resolve(request.result);
        };
      }),
  );
  expect(records).toBe(0);
});

test('plays a diagonal puzzle', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^(Play|New game)$/ }).click();
  await page.getByText('Diagonal', { exact: true }).click();
  await expect(page.getByText('The two main diagonals also hold 1–9 once each.')).toBeVisible();
  await page.getByRole('button', { name: /^Novice/ }).click();
  await expect(page.getByRole('heading', { name: 'Novice · Diagonal' })).toBeVisible({
    timeout: 15_000,
  });
  const game = (await waitForSavedGame(page)) as Awaited<ReturnType<typeof waitForSavedGame>> & {
    puzzle: { variant?: string };
  };
  expect(game.puzzle.variant).toBe('diagonal');
  // 17 cells lie on a diagonal (the centre is on both).
  await expect(page.locator('.cell.extra')).toHaveCount(17);
  await expect(cell(page, 0)).toHaveAccessibleName(/on a diagonal/);
  await expect(cell(page, 1)).not.toHaveAccessibleName(/on a diagonal/);
});

test('plays a Windoku puzzle', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^(Play|New game)$/ }).click();
  await page.getByText('Windoku', { exact: true }).click();
  await expect(page.getByText(/Four extra shaded 3 × 3 windows/)).toBeVisible();
  await page.getByRole('button', { name: /^Novice/ }).click();
  await expect(page.getByRole('heading', { name: 'Novice · Windoku' })).toBeVisible({
    timeout: 15_000,
  });
  const game = (await waitForSavedGame(page)) as Awaited<ReturnType<typeof waitForSavedGame>> & {
    puzzle: { variant?: string };
  };
  expect(game.puzzle.variant).toBe('windoku');
  // Four windows of nine cells.
  await expect(page.locator('.cell.extra')).toHaveCount(36);
  await expect(cell(page, 10)).toHaveAccessibleName(/in a window/);
  await expect(cell(page, 0)).not.toHaveAccessibleName(/in a window/);
});

test('plays a jigsaw puzzle with irregular boxes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^(Play|New game)$/ }).click();
  await page.getByText('Jigsaw', { exact: true }).click();
  await expect(page.getByText(/The boxes are irregular shapes/)).toBeVisible();
  await page.getByRole('button', { name: /^Novice/ }).click();
  await expect(page.getByRole('heading', { name: 'Novice · Jigsaw' })).toBeVisible({
    timeout: 15_000,
  });
  const game = (await waitForSavedGame(page)) as Awaited<ReturnType<typeof waitForSavedGame>> & {
    puzzle: { variant?: string };
  };
  expect(game.puzzle.variant).toBe('jigsaw');
  // Second row: boxes 0 0 0 0 1 1 2 2 2, so thick lines after its 4th and 6th cells only.
  await expect(cell(page, 11)).not.toHaveClass(/box-right/);
  await expect(cell(page, 12)).toHaveClass(/box-right/);
  await expect(cell(page, 13)).not.toHaveClass(/box-right/);
  await expect(cell(page, 14)).toHaveClass(/box-right/);
});

test('shows keyboard shortcuts with ? and from the pause menu', async ({ page }) => {
  await startGame(page);
  await page.keyboard.press('?');
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(help).toBeVisible();
  await expect(help.getByText('Move the selection')).toBeVisible();
  await expect(help.getByText('Colour the cell')).toHaveCount(0);
  await help.getByRole('button', { name: 'Resume' }).click();
  await expect(help).toBeHidden();

  // The pause menu offers them only where there can be a keyboard (not on touch-only devices).
  await page.getByRole('button', { name: 'Pause' }).click();
  const entry = page.getByRole('button', { name: 'Keyboard shortcuts' });
  if (!(await page.evaluate(() => matchMedia('(any-pointer: fine)').matches))) {
    await expect(entry).toHaveCount(0);
    return;
  }
  await entry.click();
  await help.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
});

test('guides the first game with skippable tips, once', async ({ page }) => {
  await startGame(page);
  const tip = page.locator('.tip').getByText('Tap a cell, then a number to fill it.');
  await expect(tip).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('.tip').getByText('Undo takes back any move.')).toBeVisible();
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('.tip')).toHaveCount(0);

  // Finished once (saved a moment later): a new game does not show them again.
  await expect.poll(() => readMeta(page, 'tourDone')).toBe(true);
  await page.reload();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible();
  await expect(page.locator('.tip')).toHaveCount(0);
});

test('skips the tips', async ({ page }) => {
  await startGame(page);
  await page.getByRole('button', { name: 'Skip tips' }).click();
  await expect(page.locator('.tip')).toHaveCount(0);
});

test('keeps one saved game per level and resumes each', async ({ page }) => {
  const novice = await startGame(page, 'Novice');
  const index = emptyCells(novice)[0]!;
  await cell(page, index).click();
  await page.keyboard.press(String(novice.puzzle.solution[index]));
  await expect
    .poll(async () => (await readSavedGame(page))?.values[index])
    .toBe(novice.puzzle.solution[index]);

  // A game of another level does not replace it.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.locator('.level', { hasText: 'Novice' })).toContainText('In progress');
  await page.getByRole('button', { name: /^Easy/ }).click();
  await expect(page.getByRole('heading', { name: 'Easy' })).toBeVisible({ timeout: 15_000 });
  await expect.poll(async () => (await readSavedGames(page)).length).toBe(2);

  // Home lists both; picking Novice resumes it as it was.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Saved games (2)' }).click();
  await page
    .getByRole('dialog', { name: 'Saved games' })
    .getByRole('button', { name: /^Novice/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Novice' })).toBeVisible();
  await expect(cell(page, index)).toContainText(String(novice.puzzle.solution[index]));

  // Choosing a level with a saved game asks first: Continue resumes it.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: /^Easy/ }).click();
  await page
    .getByRole('dialog', { name: 'Continue your game?' })
    .getByRole('button', { name: 'Continue' })
    .click();
  await expect(page.getByRole('heading', { name: 'Easy' })).toBeVisible();
});

test('goes back to a bookmark and to the last correct state', async ({ page }) => {
  const game = await startGame(page);
  const [a, b] = emptyCells(game);
  const wrongDigit = (cellIndex: number) => (game.puzzle.solution[cellIndex]! % 9) + 1;
  const tool = async (name: string) => {
    await page.getByRole('button', { name: 'Tools' }).click();
    await page.getByRole('button', { name }).click();
  };

  await cell(page, a!).click();
  await page.keyboard.press(String(game.puzzle.solution[a!]));
  await tool('Set bookmark');
  await expect(page.getByText(/^Bookmark set/)).toBeVisible();

  await cell(page, b!).click();
  await page.keyboard.press(String(wrongDigit(b!)));
  await expect(cell(page, b!)).toContainText(String(wrongDigit(b!)));
  await tool('Back to bookmark');
  await expect(cell(page, b!)).not.toContainText(String(wrongDigit(b!)));
  await expect(cell(page, a!)).toContainText(String(game.puzzle.solution[a!]));

  await cell(page, b!).click();
  await page.keyboard.press(String(wrongDigit(b!)));
  await tool('Back to last correct state');
  await expect(page.getByText('Took back 1 move.')).toBeVisible();
  await expect(cell(page, b!)).not.toContainText(String(wrongDigit(b!)));
});
