/**
 * Board geometry and digit bitmasks.
 *
 * Cells are indexed 0..80 in row-major order. Digit sets are bitmasks where
 * bit `d` (1 << d) represents digit d (1..9); bit 0 is unused.
 */

export type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export const CELL_COUNT = 81;
export const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const ALL_DIGITS_MASK = 0b11_1111_1110;

export const rowOf = (cell: number): number => Math.floor(cell / 9);
export const colOf = (cell: number): number => cell % 9;
export const boxOf = (cell: number): number =>
  Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);

const range9 = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export const ROWS: readonly (readonly number[])[] = range9.map((r) => range9.map((c) => r * 9 + c));
export const COLS: readonly (readonly number[])[] = range9.map((c) => range9.map((r) => r * 9 + c));
export const BOXES: readonly (readonly number[])[] = range9.map((b) =>
  range9.map((i) => (Math.floor(b / 3) * 3 + Math.floor(i / 3)) * 9 + (b % 3) * 3 + (i % 3)),
);
/** All 27 units: rows 0-8, columns 9-17, boxes 18-26. */
export const UNITS: readonly (readonly number[])[] = [...ROWS, ...COLS, ...BOXES];

/** The 20 cells sharing a row, column or box with each cell. */
export const PEERS: readonly (readonly number[])[] = Array.from(
  { length: CELL_COUNT },
  (_, cell) => {
    const peers = new Set([...ROWS[rowOf(cell)]!, ...COLS[colOf(cell)]!, ...BOXES[boxOf(cell)]!]);
    peers.delete(cell);
    return [...peers];
  },
);

export const isDigit = (n: number): n is Digit => Number.isInteger(n) && n >= 1 && n <= 9;

export const digitBit = (d: number): number => 1 << d;
export const hasDigit = (mask: number, d: number): boolean => (mask & (1 << d)) !== 0;

export function bitCount(mask: number): number {
  let count = 0;
  for (let m = mask; m !== 0; m &= m - 1) count++;
  return count;
}

export function digitsOf(mask: number): Digit[] {
  return DIGITS.filter((d) => hasDigit(mask, d));
}

/** Parses an 81-character string; `0` or `.` mean empty. */
export function parseGrid(text: string): number[] {
  const clean = text.replace(/\s/g, '');
  if (clean.length !== CELL_COUNT || !/^[0-9.]+$/.test(clean)) {
    throw new Error('A grid must have 81 characters made of digits, "0" or "."');
  }
  return [...clean].map((ch) => (ch === '.' ? 0 : Number(ch)));
}

export function formatGrid(grid: ArrayLike<number>): string {
  return Array.from(grid, (v) => (v === 0 ? '.' : String(v))).join('');
}
