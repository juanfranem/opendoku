/**
 * Board geometry and digit bitmasks.
 *
 * Cells are indexed 0..80 in row-major order (0..35 on a 6 × 6 board). Digit
 * sets are bitmasks where bit `d` (1 << d) represents digit d; bit 0 is unused.
 * The constants below describe the classic 9 × 9 board; code that must work on
 * every variant reads them from the puzzle's `Geometry`.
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

/**
 * Classic Sudoku; diagonal (X-Sudoku): both main diagonals also hold 1–9 once
 * (D-019); six: a 6 × 6 board with 2 × 3 boxes and digits 1–6 (D-020);
 * windoku: four extra 3 × 3 windows also hold 1–9 once (D-022); jigsaw: the nine
 * boxes are irregular shapes of nine cells (D-023).
 */
export const VARIANTS = ['classic', 'diagonal', 'six', 'windoku', 'jigsaw'] as const;
export type Variant = (typeof VARIANTS)[number];

/** Main diagonal (top-left to bottom-right), then the anti-diagonal. */
export const DIAGONALS: readonly (readonly number[])[] = [
  range9.map((i) => i * 9 + i),
  range9.map((i) => i * 9 + (8 - i)),
];

/** The four Windoku windows: 3 × 3 areas starting at rows and columns 1 and 5. */
export const WINDOWS: readonly (readonly number[])[] = [1, 5].flatMap((top) =>
  [1, 5].map((left) => range9.map((i) => (top + Math.floor(i / 3)) * 9 + left + (i % 3))),
);

/** The board of a variant: its size, its units and which cells must differ. */
export interface Geometry {
  variant: Variant;
  /** Rows, columns and digits: 9, or 6 for the 6 × 6 board. */
  size: number;
  cellCount: number;
  /** Rows and columns of one box: 3 × 3, or 2 × 3 on the 6 × 6 board (jigsaw boxes are irregular). */
  boxRows: number;
  boxCols: number;
  digits: readonly Digit[];
  allDigitsMask: number;
  rows: readonly (readonly number[])[];
  cols: readonly (readonly number[])[];
  boxes: readonly (readonly number[])[];
  /** Diagonals that must hold every digit (diagonal variant only). */
  diagonals: readonly (readonly number[])[];
  /** Extra 3 × 3 windows that must hold every digit (windoku variant only). */
  windows: readonly (readonly number[])[];
  /** Every unit: rows, columns, boxes, then diagonals or windows. */
  units: readonly (readonly number[])[];
  peers: readonly (readonly number[])[];
  rowOf: (cell: number) => number;
  colOf: (cell: number) => number;
  boxOf: (cell: number) => number;
}

const CLASSIC: Geometry = {
  // Exactly the classic constants, so classic puzzles never change.
  variant: 'classic',
  size: 9,
  cellCount: CELL_COUNT,
  boxRows: 3,
  boxCols: 3,
  digits: DIGITS,
  allDigitsMask: ALL_DIGITS_MASK,
  rows: ROWS,
  cols: COLS,
  boxes: BOXES,
  diagonals: [],
  windows: [],
  units: UNITS,
  peers: PEERS,
  rowOf,
  colOf,
  boxOf,
};

/** The classic board plus extra units, each cell also seeing the cells of its extra units. */
function classicWith(variant: Variant, extra: Pick<Geometry, 'diagonals' | 'windows'>): Geometry {
  const added = [...extra.diagonals, ...extra.windows];
  return {
    ...CLASSIC,
    ...extra,
    variant,
    units: [...UNITS, ...added],
    peers: Array.from({ length: CELL_COUNT }, (_, cell) => {
      const seen = added.filter((u) => u.includes(cell)).flat();
      return [...new Set([...PEERS[cell]!, ...seen])].filter((c) => c !== cell);
    }),
  };
}

/**
 * The jigsaw board's boxes: the box (0–8) of each cell, row by row. Every box is
 * nine connected cells; a test checks that the layout has solutions.
 */
const JIGSAW_LAYOUT = [
  '000111122',
  '000011222',
  '300411122',
  '334445522',
  '333444555',
  '336644555',
  '366677785',
  '666777888',
  '677788888',
].join('');

/** The classic rows and columns with the irregular jigsaw boxes. */
function jigsawGeometry(): Geometry {
  const boxOf = (cell: number) => Number(JIGSAW_LAYOUT[cell]);
  const boxes = range9.map((b) => [...Array(CELL_COUNT).keys()].filter((c) => boxOf(c) === b));
  const units = [...ROWS, ...COLS, ...boxes];
  return {
    ...CLASSIC,
    variant: 'jigsaw',
    boxes,
    units,
    peers: peersFrom(units, CELL_COUNT),
    boxOf,
  };
}

const peersFrom = (units: readonly (readonly number[])[], cellCount: number) =>
  Array.from({ length: cellCount }, (_, cell) => [
    ...new Set(
      units
        .filter((u) => u.includes(cell))
        .flat()
        .filter((c) => c !== cell),
    ),
  ]);

/** A 6 × 6 board: six rows and columns, boxes of 2 rows × 3 columns. */
function sixGeometry(): Geometry {
  const size = 6;
  const range = [0, 1, 2, 3, 4, 5];
  const row = (cell: number) => Math.floor(cell / size);
  const col = (cell: number) => cell % size;
  const box = (cell: number) => Math.floor(row(cell) / 2) * 2 + Math.floor(col(cell) / 3);
  const rows = range.map((r) => range.map((c) => r * size + c));
  const cols = range.map((c) => range.map((r) => r * size + c));
  const boxes = range.map((b) =>
    range.map((i) => (Math.floor(b / 2) * 2 + Math.floor(i / 3)) * size + (b % 2) * 3 + (i % 3)),
  );
  const units = [...rows, ...cols, ...boxes];
  return {
    variant: 'six',
    size,
    cellCount: size * size,
    boxRows: 2,
    boxCols: 3,
    digits: DIGITS.slice(0, size),
    allDigitsMask: 0b111_1110,
    rows,
    cols,
    boxes,
    diagonals: [],
    windows: [],
    units,
    peers: peersFrom(units, size * size),
    rowOf: row,
    colOf: col,
    boxOf: box,
  };
}

export const GEOMETRY: Readonly<Record<Variant, Geometry>> = {
  classic: CLASSIC,
  diagonal: classicWith('diagonal', { diagonals: DIAGONALS, windows: [] }),
  six: sixGeometry(),
  windoku: classicWith('windoku', { diagonals: [], windows: WINDOWS }),
  jigsaw: jigsawGeometry(),
};

/** Whether the cell's right neighbour lies in another box (a thick line between them). */
export const boxEndsRight = (geometry: Geometry, cell: number): boolean =>
  geometry.colOf(cell) < geometry.size - 1 && geometry.boxOf(cell) !== geometry.boxOf(cell + 1);

/** Whether the cell below lies in another box. */
export const boxEndsBelow = (geometry: Geometry, cell: number): boolean =>
  geometry.rowOf(cell) < geometry.size - 1 &&
  geometry.boxOf(cell) !== geometry.boxOf(cell + geometry.size);

export const isVariant = (value: unknown): value is Variant =>
  typeof value === 'string' && (VARIANTS as readonly string[]).includes(value);

/** The geometry of a puzzle (no variant means classic). */
export const geometryOf = (puzzle: { variant?: Variant }): Geometry =>
  GEOMETRY[puzzle.variant ?? 'classic'];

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
