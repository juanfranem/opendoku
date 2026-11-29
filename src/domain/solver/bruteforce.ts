import { ALL_DIGITS_MASK, CELL_COUNT, bitCount, boxOf, colOf, digitsOf, rowOf } from '../board';
import type { Rng } from '../random';

interface Search {
  grid: Uint8Array;
  rows: Uint16Array;
  cols: Uint16Array;
  boxes: Uint16Array;
}

/** Builds the search state, or returns null if the givens already conflict. */
function init(grid: ArrayLike<number>): Search | null {
  const s: Search = {
    grid: Uint8Array.from(grid),
    rows: new Uint16Array(9),
    cols: new Uint16Array(9),
    boxes: new Uint16Array(9),
  };
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const d = s.grid[cell]!;
    if (d === 0) continue;
    const bit = 1 << d;
    const r = rowOf(cell);
    const c = colOf(cell);
    const b = boxOf(cell);
    if ((s.rows[r]! | s.cols[c]! | s.boxes[b]!) & bit) return null;
    s.rows[r]! |= bit;
    s.cols[c]! |= bit;
    s.boxes[b]! |= bit;
  }
  return s;
}

/** Depth-first search choosing the most constrained cell first. Calls `onSolution` per solution; stops when it returns true. */
function search(s: Search, rng: Rng | undefined, onSolution: () => boolean): boolean {
  let best = -1;
  let bestMask = 0;
  let bestCount = 10;
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (s.grid[cell] !== 0) continue;
    const mask =
      ALL_DIGITS_MASK & ~(s.rows[rowOf(cell)]! | s.cols[colOf(cell)]! | s.boxes[boxOf(cell)]!);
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

  const r = rowOf(best);
  const c = colOf(best);
  const b = boxOf(best);
  const digits = rng ? rng.shuffle(digitsOf(bestMask)) : digitsOf(bestMask);
  for (const d of digits) {
    const bit = 1 << d;
    s.grid[best] = d;
    s.rows[r]! |= bit;
    s.cols[c]! |= bit;
    s.boxes[b]! |= bit;
    if (search(s, rng, onSolution)) return true;
    s.rows[r]! &= ~bit;
    s.cols[c]! &= ~bit;
    s.boxes[b]! &= ~bit;
  }
  s.grid[best] = 0;
  return false;
}

/** Returns one solution (randomised when `rng` is given), or null if none exists. */
export function solve(grid: ArrayLike<number>, rng?: Rng): number[] | null {
  const s = init(grid);
  if (!s) return null;
  let solution: number[] | null = null;
  search(s, rng, () => {
    solution = Array.from(s.grid);
    return true;
  });
  return solution;
}

/** Counts solutions, stopping at `limit` (2 is enough to test uniqueness). */
export function countSolutions(grid: ArrayLike<number>, limit = 2): number {
  const s = init(grid);
  if (!s) return 0;
  let count = 0;
  search(s, undefined, () => ++count >= limit);
  return count;
}
