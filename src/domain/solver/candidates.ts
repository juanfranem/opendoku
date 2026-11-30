import { ALL_DIGITS_MASK, CELL_COUNT, GEOMETRY, type Geometry } from '../board';

/** Working state for the logical solver: placed values plus pencil-mark candidates. */
export interface CandidateGrid {
  values: Uint8Array;
  /** Candidate bitmask per cell; 0 for filled cells. */
  cands: Uint16Array;
  /** Units and peers of the puzzle's variant. */
  geometry: Geometry;
}

export function createCandidateGrid(
  values: ArrayLike<number>,
  geometry: Geometry = GEOMETRY.classic,
): CandidateGrid {
  const g: CandidateGrid = {
    values: Uint8Array.from(values),
    cands: new Uint16Array(CELL_COUNT),
    geometry,
  };
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (g.values[cell] !== 0) continue;
    let used = 0;
    for (const peer of geometry.peers[cell]!) used |= 1 << g.values[peer]!;
    g.cands[cell] = ALL_DIGITS_MASK & ~used;
  }
  return g;
}

export function placeDigit(g: CandidateGrid, cell: number, digit: number): void {
  g.values[cell] = digit;
  g.cands[cell] = 0;
  const bit = 1 << digit;
  for (const peer of g.geometry.peers[cell]!) g.cands[peer]! &= ~bit;
}

export function eliminateDigit(g: CandidateGrid, cell: number, digit: number): void {
  g.cands[cell]! &= ~(1 << digit);
}
