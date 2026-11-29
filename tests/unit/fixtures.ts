import { parseGrid } from '../../src/domain/board';
import type { Puzzle } from '../../src/domain/generator';

/** A classic singles-only puzzle and its solution. */
export const CLASSIC = {
  givens: parseGrid(
    '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
  ),
  solution: parseGrid(
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  ),
};

export function classicPuzzle(): Puzzle {
  return {
    givens: [...CLASSIC.givens],
    solution: [...CLASSIC.solution],
    difficulty: 'easy',
    seed: 'fixture',
    generatorVersion: 1,
    steps: 0,
  };
}

/** True when the grid is a complete, valid Sudoku. */
export function isValidSolution(grid: readonly number[]): boolean {
  const ok = (cells: number[]) => new Set(cells.map((c) => grid[c])).size === 9;
  for (let i = 0; i < 9; i++) {
    const row = [...Array(9).keys()].map((c) => i * 9 + c);
    const col = [...Array(9).keys()].map((r) => r * 9 + i);
    const box = [...Array(9).keys()].map(
      (k) => (Math.floor(i / 3) * 3 + Math.floor(k / 3)) * 9 + (i % 3) * 3 + (k % 3),
    );
    if (!ok(row) || !ok(col) || !ok(box)) return false;
  }
  return grid.every((v) => v >= 1 && v <= 9);
}
