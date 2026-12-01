import { describe, expect, it } from 'vitest';
import { GEOMETRY, digitBit } from '../../src/domain/board';
import { customPuzzle, readGivens, shareLink } from '../../src/domain/custom';
import { difficultiesFor } from '../../src/domain/difficulty';
import {
  autoFillNotes,
  createGame,
  digitProgress,
  enterDigit,
  toggleNote,
} from '../../src/domain/game';
import { generate } from '../../src/domain/generator';
import { findHint } from '../../src/domain/hints';
import { countSolutions } from '../../src/domain/solver/bruteforce';
import { createBackup, parseBackup } from '../../src/storage/backup';
import { DEFAULT_SETTINGS } from '../../src/storage/db';

const NOW = '2026-12-01T10:00:00.000Z';
const six = GEOMETRY.six;

describe('6 × 6 board', () => {
  it('has 36 cells in six rows, columns and 2 × 3 boxes', () => {
    expect(six.cellCount).toBe(36);
    expect(six.units).toHaveLength(18);
    for (const unit of six.units) expect(unit).toHaveLength(6);
    // Box 1 is the top-right one: rows 1–2, columns 4–6.
    expect(six.boxes[1]).toEqual([3, 4, 5, 9, 10, 11]);
    // 5 in the row + 5 in the column + 3 more in the box.
    for (const peers of six.peers) expect(peers).toHaveLength(12);
  });

  it('offers the three gentlest levels', () => {
    expect(difficultiesFor('six')).toEqual(['novice', 'easy', 'medium']);
    expect(difficultiesFor('classic')).toHaveLength(6);
  });

  it.each(['novice', 'easy', 'medium'] as const)(
    'generates unique %s puzzles with digits 1–6, the same for the same seed',
    (difficulty) => {
      const puzzle = generate(difficulty, 'kids', 'six');
      expect(puzzle.variant).toBe('six');
      expect(puzzle.givens).toHaveLength(36);
      expect(puzzle.solution.every((d) => d >= 1 && d <= 6)).toBe(true);
      expect(countSolutions(puzzle.givens, 2, 'six')).toBe(1);
      expect(generate(difficulty, 'kids', 'six')).toEqual(puzzle);
    },
  );

  it('plays with digits 1–6 only', () => {
    const puzzle = generate('easy', 'play', 'six');
    let game = createGame({ id: 'g', puzzle, now: NOW });
    const cell = puzzle.givens.indexOf(0);
    expect(enterDigit(game, cell, 7, NOW)).toBe(game);
    expect(toggleNote(game, cell, 9, NOW)).toBe(game);

    game = autoFillNotes(game, NOW);
    expect(game.notes.every((mask) => (mask & ~six.allDigitsMask) === 0)).toBe(true);
    game = enterDigit(game, cell, puzzle.solution[cell] as 1, NOW);
    const progress = digitProgress(game);
    expect([7, 8, 9].map((d) => progress[d as 7])).toEqual([0, 0, 0]);
    expect(findHint(game.values, puzzle.solution, null, six)?.digit).toBeLessThanOrEqual(6);
    expect(game.notes[cell]).toBe(0);
    expect(digitBit(6) & six.allDigitsMask).not.toBe(0);
  });

  it('shares and reads back a 6 × 6 puzzle', () => {
    const puzzle = generate('novice', 'share', 'six');
    const link = shareLink(puzzle.givens, 'https://example.test/', undefined, 'six');
    expect(link).toContain('&variant=six');
    expect(readGivens(link, 'six')).toEqual(puzzle.givens);
    // Not a 9 × 9 puzzle.
    expect(readGivens(link, 'classic')).toBeNull();
    const entered = customPuzzle(puzzle.givens, 'six');
    expect(entered.ok && entered.puzzle.solution).toEqual(puzzle.solution);
    expect(
      customPuzzle(
        puzzle.givens.map((v) => (v === 0 ? 0 : 7)),
        'six',
      ),
    ).toEqual({
      ok: false,
      error: 'format',
    });
  });

  it('round-trips a 6 × 6 game in a backup', () => {
    // As entered (a generated puzzle also carries maxTier, which backups do not keep).
    const entered = customPuzzle(generate('easy', 'backup', 'six').givens, 'six');
    if (!entered.ok) throw new Error('not a valid puzzle');
    const puzzle = entered.puzzle;
    const cell = puzzle.givens.indexOf(0);
    const game = toggleNote(createGame({ id: 'g', puzzle, now: NOW }), cell, 3, NOW);
    const data = {
      settings: { ...DEFAULT_SETTINGS, variant: 'six' as const },
      savedGames: [game],
      records: [],
    };
    expect(parseBackup(JSON.stringify(createBackup(data, NOW, '0.26.0')))).toEqual({
      ok: true,
      data,
    });
  });
});
