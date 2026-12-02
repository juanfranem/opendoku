import { GEOMETRY, bitCount, digitsOf, type Geometry, type Variant } from '../board';
import type { Rng } from '../random';

interface Search {
  grid: Uint8Array;
  /** Digits already used in each unit of the geometry (rows, columns, boxes, diagonals). */
  used: Uint16Array;
  /** The units each cell belongs to. */
  cellUnits: readonly (readonly number[])[];
  allDigitsMask: number;
  /** Cells still allowed to be tried before the search gives up (Infinity: never). */
  budget: number;
}

const cellUnitsCache = new Map<Geometry, number[][]>();

function cellUnitsOf(geometry: Geometry): number[][] {
  let cellUnits = cellUnitsCache.get(geometry);
  if (!cellUnits) {
    cellUnits = Array.from({ length: geometry.cellCount }, () => []);
    geometry.units.forEach((unit, u) => unit.forEach((cell) => cellUnits![cell]!.push(u)));
    cellUnitsCache.set(geometry, cellUnits);
  }
  return cellUnits;
}

const usedBy = (s: Search, cell: number): number => {
  let mask = 0;
  for (const u of s.cellUnits[cell]!) mask |= s.used[u]!;
  return mask;
};

function mark(s: Search, cell: number, bit: number, on: boolean): void {
  for (const u of s.cellUnits[cell]!) {
    if (on) s.used[u]! |= bit;
    else s.used[u]! &= ~bit;
  }
}

/** Builds the search state, or returns null if the givens already conflict. */
function init(grid: ArrayLike<number>, variant: Variant): Search | null {
  const geometry = GEOMETRY[variant];
  const s: Search = {
    grid: Uint8Array.from(grid),
    used: new Uint16Array(geometry.units.length),
    cellUnits: cellUnitsOf(geometry),
    allDigitsMask: geometry.allDigitsMask,
    budget: Infinity,
  };
  for (let cell = 0; cell < s.grid.length; cell++) {
    const d = s.grid[cell]!;
    if (d === 0) continue;
    const bit = 1 << d;
    if (usedBy(s, cell) & bit) return null;
    mark(s, cell, bit, true);
  }
  return s;
}

/** Depth-first search choosing the most constrained cell first. Calls `onSolution` per solution; stops when it returns true. */
function search(s: Search, rng: Rng | undefined, onSolution: () => boolean): boolean {
  let best = -1;
  let bestMask = 0;
  let bestCount = 10;
  for (let cell = 0; cell < s.grid.length; cell++) {
    if (s.grid[cell] !== 0) continue;
    const mask = s.allDigitsMask & ~usedBy(s, cell);
    const count = bitCount(mask);
    if (count === 0) return false;
    if (count < bestCount) {
      best = cell;
      bestMask = mask;
      bestCount = count;
      if (count === 1) break;
    }
  }
  if (best === -1) return onSolution();

  const digits = rng ? rng.shuffle(digitsOf(bestMask)) : digitsOf(bestMask);
  for (const d of digits) {
    if (--s.budget < 0) break;
    const bit = 1 << d;
    s.grid[best] = d;
    mark(s, best, bit, true);
    if (search(s, rng, onSolution)) return true;
    mark(s, best, bit, false);
  }
  s.grid[best] = 0;
  return false;
}

/** Returns one solution (randomised when `rng` is given), or null if none exists. */
export function solve(
  grid: ArrayLike<number>,
  rng?: Rng,
  variant: Variant = 'classic',
): number[] | null {
  const s = init(grid, variant);
  if (!s) return null;
  let solution: number[] | null = null;
  search(s, rng, () => {
    solution = Array.from(s.grid);
    return true;
  });
  return solution;
}

/**
 * Placements a jigsaw fill may try before it starts over. Random fills of the
 * irregular boxes usually finish within a few hundred placements, but some
 * random orders run into dead ends that take seconds to back out of; starting
 * over with the next random numbers is far cheaper. Other variants never get
 * stuck like this and keep an unlimited search, so their puzzles are unchanged.
 */
const RESTART_BUDGET: Partial<Record<Variant, number>> = { jigsaw: 2_000 };

/** A random complete grid of the variant; deterministic for a given `rng` state. */
export function fillGrid(rng: Rng, variant: Variant = 'classic'): number[] {
  const empty = new Array<number>(GEOMETRY[variant].cellCount).fill(0);
  const budget = RESTART_BUDGET[variant] ?? Infinity;
  for (;;) {
    const s = init(empty, variant)!;
    s.budget = budget;
    let solution: number[] | null = null;
    search(s, rng, () => {
      solution = Array.from(s.grid);
      return true;
    });
    if (solution) return solution;
  }
}

/** Counts solutions, stopping at `limit` (2 is enough to test uniqueness). */
export function countSolutions(
  grid: ArrayLike<number>,
  limit = 2,
  variant: Variant = 'classic',
): number {
  const s = init(grid, variant);
  if (!s) return 0;
  let count = 0;
  search(s, undefined, () => ++count >= limit);
  return count;
}
