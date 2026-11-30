import { describe, expect, it } from 'vitest';
import {
  customPuzzle,
  readGivens,
  readTargetTime,
  readVariant,
  shareLink,
} from '../../src/domain/custom';
import { generate } from '../../src/domain/generator';
import { CLASSIC } from './fixtures';

const CLASSIC_TEXT =
  '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';

describe('beat my time links', () => {
  const BASE = 'https://example.org/';

  it('adds the time in whole seconds and reads it back', () => {
    const link = shareLink(CLASSIC.givens, BASE, 754_400);
    expect(link).toBe(`${BASE}#puzzle=${CLASSIC.givens.join('')}&time=754`);
    expect(readGivens(link)).toEqual(CLASSIC.givens);
    expect(readTargetTime(link)).toBe(754_000);
  });

  it('has no time unless one is given', () => {
    expect(shareLink(CLASSIC.givens, BASE)).not.toContain('time=');
    expect(readTargetTime(shareLink(CLASSIC.givens, BASE))).toBeNull();
  });

  it('ignores malformed or out-of-range times', () => {
    const puzzle = `#puzzle=${CLASSIC.givens.join('')}`;
    expect(readTargetTime(`${puzzle}&time=0`)).toBeNull();
    expect(readTargetTime(`${puzzle}&time=360000`)).toBeNull();
    expect(readTargetTime(`${puzzle}&time=12x`)).toBeNull();
    expect(readTargetTime(`${puzzle}&time=-5`)).toBeNull();
    expect(readTargetTime(`${puzzle}&time=359999`)).toBe(359_999_000);
  });
});

describe('diagonal links and puzzles', () => {
  it('carries a non-classic variant in the link, before the time', () => {
    const link = shareLink(CLASSIC.givens, 'https://example.org/', 60_000, 'diagonal');
    expect(link).toMatch(/&variant=diagonal&time=60$/);
    expect(readVariant(link)).toBe('diagonal');
    expect(readTargetTime(link)).toBe(60_000);
    expect(readGivens(link)).toEqual(CLASSIC.givens);
    expect(readVariant(shareLink(CLASSIC.givens, 'https://example.org/'))).toBe('classic');
    expect(readVariant('#puzzle=1&variant=hexagon')).toBe('classic');
  });

  it('validates entered puzzles with the diagonal rules', () => {
    // A classic grid whose solution breaks the diagonals is not a diagonal puzzle.
    const result = customPuzzle(CLASSIC.givens, 'diagonal');
    expect(result.ok).toBe(false);
    const diagonal = generate('easy', 'test:diagonal-entry', 'diagonal');
    const entered = customPuzzle(diagonal.givens, 'diagonal');
    expect(entered.ok && entered.puzzle.variant).toBe('diagonal');
    expect(entered.ok && entered.puzzle.solution).toEqual(diagonal.solution);
  });
});

describe('custom puzzles', () => {
  it('reads grids with dots, zeros, spaces and line breaks, or from a share link', () => {
    expect(readGivens(CLASSIC_TEXT)).toEqual(CLASSIC.givens);
    const zeros = CLASSIC_TEXT.replace(/\./g, '0');
    expect(readGivens(zeros.match(/.{9}/g)!.join('\n'))).toEqual(CLASSIC.givens);
    expect(readGivens(shareLink(CLASSIC.givens, 'https://example.org/'))).toEqual(CLASSIC.givens);
    expect(readGivens('123')).toBeNull();
    expect(readGivens(CLASSIC_TEXT.replace('5', 'x'))).toBeNull();
  });

  it('accepts a unique puzzle and grades its difficulty', () => {
    const result = customPuzzle(CLASSIC.givens);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.puzzle.solution).toEqual(CLASSIC.solution);
    expect(['novice', 'easy']).toContain(result.puzzle.difficulty);

    const hard = generate('hard', 'custom-grade');
    const graded = customPuzzle(hard.givens);
    expect(graded.ok && graded.puzzle.difficulty).toBe('hard');
  });

  it('rejects clashes, impossible and ambiguous puzzles', () => {
    const clash = [...CLASSIC.givens];
    clash[2] = 5; // a second 5 in the first row
    expect(customPuzzle(clash)).toEqual({ ok: false, error: 'conflict' });

    // No clash, but the last cell of row 1 has no digit left: 1–8 are in its
    // row and 9 is just below it.
    const impossible = new Array<number>(81).fill(0);
    [1, 2, 3, 4, 5, 6, 7, 8].forEach((d, i) => (impossible[i] = d));
    impossible[17] = 9;
    expect(customPuzzle(impossible)).toEqual({ ok: false, error: 'noSolution' });

    expect(customPuzzle(new Array<number>(81).fill(0))).toEqual({
      ok: false,
      error: 'multipleSolutions',
    });
    expect(customPuzzle(CLASSIC.solution)).toEqual({ ok: false, error: 'format' });
  });
});
