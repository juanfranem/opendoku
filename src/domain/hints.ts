import { GEOMETRY, bitCount, hasDigit, type Geometry } from './board';
import { createCandidateGrid, type CandidateGrid } from './solver/candidates';
import { applyStep, nextStep } from './solver/logical';
import { TECHNIQUE_TIER, type Technique } from './solver/techniques';

export type HintUnit = 'box' | 'row' | 'column' | 'diagonal' | 'window';

/** Why a hinted digit goes in its cell, in terms a player can check. */
export interface HintReason {
  /**
   * hidden: the only place for the digit in one of the cell's units (whose
   * cells are given); naked: the only digit left for the cell; null: no simple
   * reason (the cell was picked by the player, or logic got stuck).
   */
  single: { kind: 'hidden'; unit: HintUnit; cells: readonly number[] } | { kind: 'naked' } | null;
  /** Hardest technique needed first to rule out other candidates, if any. */
  after: Technique | null;
}

export interface Hint {
  cell: number;
  digit: number;
  reason: HintReason;
}

/** The units of a cell in the order people usually scan: box, row, column, then diagonals and windows. */
function unitsOf(cell: number, geometry: Geometry): [HintUnit, readonly number[]][] {
  const { boxes, rows, cols, boxOf, rowOf, colOf } = geometry;
  const units: [HintUnit, readonly number[]][] = [
    ['box', boxes[boxOf(cell)]!],
    ['row', rows[rowOf(cell)]!],
    ['column', cols[colOf(cell)]!],
  ];
  for (const diagonal of geometry.diagonals)
    if (diagonal.includes(cell)) units.push(['diagonal', diagonal]);
  for (const window of geometry.windows) if (window.includes(cell)) units.push(['window', window]);
  return units;
}

/** Hidden single (box, row, column, diagonal, window) or naked single. */
function singleReason(g: CandidateGrid, cell: number, digit: number): HintReason['single'] {
  for (const [unit, cells] of unitsOf(cell, g.geometry)) {
    const places = cells.filter((c) => g.values[c] === 0 && hasDigit(g.cands[c]!, digit));
    if (places.length === 1 && places[0] === cell) return { kind: 'hidden', unit, cells };
  }
  return bitCount(g.cands[cell]!) === 1 ? { kind: 'naked' } : null;
}

/**
 * Picks the hint cell and explains it. Wrong entries are ignored. With `cell`,
 * that cell is revealed; otherwise the cell a human would most easily solve
 * next, falling back to the first unsolved cell if logic gets stuck.
 */
export function findHint(
  values: readonly number[],
  solution: readonly number[],
  cell: number | null = null,
  geometry: Geometry = GEOMETRY.classic,
): Hint | null {
  const correct = values.map((v, i) => (v === solution[i] ? v : 0));
  const g = createCandidateGrid(correct, geometry);
  const hint = (c: number, reason: HintReason): Hint => ({ cell: c, digit: solution[c]!, reason });

  if (cell !== null)
    return hint(cell, { single: singleReason(g, cell, solution[cell]!), after: null });

  let after: Technique | null = null;
  for (let step = nextStep(g); step; step = nextStep(g)) {
    const placement = step.placements[0];
    if (placement) {
      return hint(placement.cell, {
        single: singleReason(g, placement.cell, placement.digit),
        after,
      });
    }
    if (!after || TECHNIQUE_TIER[step.technique] > TECHNIQUE_TIER[after]) after = step.technique;
    applyStep(g, step);
  }
  for (let c = 0; c < correct.length; c++) {
    if (correct[c] === 0) return hint(c, { single: null, after: null });
  }
  return null;
}
