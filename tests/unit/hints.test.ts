import { describe, expect, it } from 'vitest';
import { BOXES, COLS, PEERS, ROWS, boxOf, colOf, rowOf } from '../../src/domain/board';
import { generate } from '../../src/domain/generator';
import { findHint, type HintReason } from '../../src/domain/hints';
import { TECHNIQUE_TIER } from '../../src/domain/solver/techniques';
import { CLASSIC } from './fixtures';

/** Digits that do not clash with the row, column or box (checked without the solver). */
function fits(values: readonly number[], cell: number, digit: number): boolean {
  return values[cell] === 0 && PEERS[cell]!.every((p) => values[p] !== digit);
}

/** Checks a reason given without advanced techniques against the plain rules. */
function expectTrue(values: readonly number[], cell: number, digit: number, reason: HintReason) {
  const { single } = reason;
  if (single?.kind === 'hidden') {
    // Classic puzzles only here: the unit must be the cell's own box, row or column.
    const own = { box: BOXES[boxOf(cell)], row: ROWS[rowOf(cell)], column: COLS[colOf(cell)] };
    expect(single.unit).not.toBe('diagonal');
    expect(single.cells).toEqual(own[single.unit as keyof typeof own]);
    expect(single.cells.filter((c) => fits(values, c, digit))).toEqual([cell]);
  } else if (single?.kind === 'naked') {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => fits(values, cell, d))).toEqual([digit]);
  }
}

/** Solves a puzzle hint by hint, checking every explanation. */
function playWithHints(givens: readonly number[], solution: readonly number[]) {
  const values = [...givens];
  const reasons: HintReason[] = [];
  for (let hint = findHint(values, solution); hint; hint = findHint(values, solution)) {
    expect(hint.digit).toBe(solution[hint.cell]);
    expect(hint.reason.single).not.toBeNull();
    if (hint.reason.after) expect(TECHNIQUE_TIER[hint.reason.after]).toBeGreaterThan(2);
    else expectTrue(values, hint.cell, hint.digit, hint.reason);
    reasons.push(hint.reason);
    values[hint.cell] = hint.digit;
  }
  expect(values).toEqual(solution);
  return reasons;
}

describe('explained hints', () => {
  it('explains every hint of an easy puzzle with plain rules', () => {
    const reasons = playWithHints(CLASSIC.givens, CLASSIC.solution);
    expect(reasons.every((r) => r.after === null)).toBe(true);
    expect(reasons.some((r) => r.single?.kind === 'hidden')).toBe(true);
  });

  it('names the advanced technique a hard puzzle needs first', () => {
    const puzzle = generate('hard', 'hint-explanations');
    const reasons = playWithHints(puzzle.givens, puzzle.solution);
    expect(reasons.some((r) => r.after !== null)).toBe(true);
  });

  it('ignores wrong entries', () => {
    const values = [...CLASSIC.givens];
    const wrong = values.indexOf(0);
    values[wrong] = CLASSIC.solution[wrong] === 1 ? 2 : 1;
    const hint = findHint(values, CLASSIC.solution, wrong)!;
    expect(hint).toMatchObject({ cell: wrong, digit: CLASSIC.solution[wrong] });
  });

  it('explains a chosen cell only when plain rules show it', () => {
    // With only one empty cell, it is the last place in its box.
    const values = [...CLASSIC.solution];
    values[40] = 0;
    expect(findHint(values, CLASSIC.solution, 40)!.reason).toEqual({
      single: { kind: 'hidden', unit: 'box', cells: BOXES[4] },
      after: null,
    });
    // Any reason given for a chosen cell must hold on the current board.
    const start = findHint(CLASSIC.givens, CLASSIC.solution, 2)!;
    expect(start.cell).toBe(2);
    if (start.reason.single) expectTrue(CLASSIC.givens, 2, start.digit, start.reason);
  });
});
