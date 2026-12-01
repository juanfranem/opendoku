import { GEOMETRY, bitCount, digitsOf, type Geometry, type Variant } from '../board';
import type { Rng } from '../random';

interface Search {
  grid: Uint8Array;
  /** Digits already used in each unit of the geometry (rows, columns, boxes, diagonals). */
  used: Uint16Array;
  /** The units each cell belongs to. */
  cellUnits: readonly (readonly number[])[];
  allDigitsMask: number;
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
