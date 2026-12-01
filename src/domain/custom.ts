/**
 * Puzzles entered by the player or opened from a share link: an 81-digit
 * (36 on a 6 × 6 board) string of givens (0 or . for empty). They must have exactly one solution;
 * difficulty is graded like generated puzzles.
 */
import { GEOMETRY, isVariant, type Variant } from './board';
import { difficultiesFor, levelsFor, type Difficulty } from './difficulty';
import { GENERATOR_VERSION, type Puzzle } from './generator';
import { countSolutions, solve } from './solver/bruteforce';
import { grade } from './solver/logical';

export type CustomPuzzleError = 'format' | 'conflict' | 'noSolution' | 'multipleSolutions';

export type CustomPuzzleResult =
  { ok: true; puzzle: Puzzle } | { ok: false; error: CustomPuzzleError };

/** URL hash key used by share links: `#puzzle=<81 digits>`. */
export const SHARE_KEY = 'puzzle';

/**
 * Reads givens from pasted text: a bare grid (whitespace and line breaks
 * allowed) or a share link. Returns null when it does not have the variant's
 * cell count (81, or 36 on a 6 × 6 board).
 */
export function readGivens(text: string, variant: Variant = 'classic'): number[] | null {
  const cells = GEOMETRY[variant].cellCount;
  const fromLink = new RegExp(`${SHARE_KEY}=([0-9.]{${cells}})(?![0-9.])`).exec(text)?.[1];
  const clean = fromLink ?? text.replace(/\s/g, '');
  if (!new RegExp(`^[0-9.]{${cells}}$`).test(clean)) return null;
  return [...clean].map((ch) => (ch === '.' ? 0 : Number(ch)));
}

/** Validates givens and builds a playable puzzle with its solution and graded difficulty. */
export function customPuzzle(
  givens: readonly number[],
  variant: Variant = 'classic',
): CustomPuzzleResult {
  const geometry = GEOMETRY[variant];
  if (
    givens.length !== geometry.cellCount ||
    givens.every((v) => v !== 0) ||
    givens.some((v) => v > geometry.size)
  ) {
    return { ok: false, error: 'format' };
  }
  const clash = givens.some(
    (v, cell) => v !== 0 && geometry.peers[cell]!.some((p) => givens[p] === v),
  );
  if (clash) return { ok: false, error: 'conflict' };

  const solutions = countSolutions(givens, 2, variant);
  if (solutions === 0) return { ok: false, error: 'noSolution' };
  if (solutions > 1) return { ok: false, error: 'multipleSolutions' };

  const graded = grade(givens, geometry);
  // Puzzles beyond the implemented techniques count as the hardest level.
  const offered = difficultiesFor(variant);
  const hardest = offered.at(-1)!;
  const difficulty: Difficulty = graded.solved
    ? (offered.find((d) => levelsFor(variant)[d]!.tier >= graded.maxTier) ?? hardest)
    : hardest;
  return {
    ok: true,
    puzzle: {
      givens: [...givens],
      solution: solve(givens, undefined, variant)!,
      difficulty,
      seed: `custom:${givens.join('')}`,
      generatorVersion: GENERATOR_VERSION,
      steps: graded.steps,
      ...(variant === 'classic' ? {} : { variant }),
    },
  };
}

/** URL hash key for the time to beat, in whole seconds: `&time=<seconds>` (D-018). */
export const TIME_KEY = 'time';
/** Longest time to beat accepted from a link: 99:59:59. */
const MAX_TIME_SECONDS = 359_999;

/**
 * Share link for a puzzle's givens (digits only: trailing dots get cut by some
 * linkifiers), optionally with a time to beat in milliseconds.
 */
export function shareLink(
  givens: readonly number[],
  base: string,
  timeMs?: number,
  variant: Variant = 'classic',
): string {
  const puzzle = `${base}#${SHARE_KEY}=${givens.join('')}`;
  const link = variant === 'classic' ? puzzle : `${puzzle}&${VARIANT_KEY}=${variant}`;
  if (timeMs === undefined) return link;
  const seconds = Math.min(Math.max(1, Math.round(timeMs / 1000)), MAX_TIME_SECONDS);
  return `${link}&${TIME_KEY}=${seconds}`;
}

/** URL hash key for a non-classic variant: `&variant=diagonal` (D-019). */
export const VARIANT_KEY = 'variant';

/** The variant in a share link or pasted text; classic when absent or unknown. */
export function readVariant(text: string): Variant {
  const value = new RegExp(`[#&]${VARIANT_KEY}=([a-z]+)`).exec(text)?.[1];
  return isVariant(value) ? value : 'classic';
}

/** The time to beat in a share link, in milliseconds; null when absent or invalid. */
export function readTargetTime(text: string): number | null {
  const match = new RegExp(`[#&]${TIME_KEY}=(\\d{1,6})(?:&|$)`).exec(text)?.[1];
  const seconds = match === undefined ? NaN : Number(match);
  return seconds >= 1 && seconds <= MAX_TIME_SECONDS ? seconds * 1000 : null;
}
