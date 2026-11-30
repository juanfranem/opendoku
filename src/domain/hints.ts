import { BOXES, CELL_COUNT, COLS, ROWS, bitCount, boxOf, colOf, hasDigit, rowOf } from './board';
import { createCandidateGrid, type CandidateGrid } from './solver/candidates';
import { applyStep, nextStep } from './solver/logical';
import { TECHNIQUE_TIER, type Technique } from './solver/techniques';

export type HintUnit = 'box' | 'row' | 'column';

/** Why a hinted digit goes in its cell, in terms a player can check. */
export interface HintReason {
  /**
   * hidden: the only place for the digit in the cell's box, row or column;
   * naked: the only digit left for the cell; null: no simple reason (the cell
   * was picked by the player, or logic got stuck).
   */
  single: { kind: 'hidden'; unit: HintUnit } | { kind: 'naked' } | null;
  /** Hardest technique needed first to rule out other candidates, if any. */
  after: Technique | null;
}

export interface Hint {
  cell: number;
  digit: number;
  reason: HintReason;
}

const UNIT_LOOKUP: readonly [HintUnit, readonly (readonly number[])[], (cell: number) => number][] =
  [
    ['box', BOXES, boxOf],
    ['row', ROWS, rowOf],
    ['column', COLS, colOf],
  ];

/** The cells of `cell`'s box, row or column. */
export function unitCells(cell: number, unit: HintUnit): readonly number[] {
  const [, units, indexOf] = UNIT_LOOKUP.find(([u]) => u === unit)!;
  return units[indexOf(cell)]!;
}

/** Hidden single (box, then row, then column, as people usually scan) or naked single. */
function singleReason(g: CandidateGrid, cell: number, digit: number): HintReason['single'] {
  for (const [unit, units, indexOf] of UNIT_LOOKUP) {
    const places = units[indexOf(cell)]!.filter(
      (c) => g.values[c] === 0 && hasDigit(g.cands[c]!, digit),
    );
    if (places.length === 1 && places[0] === cell) return { kind: 'hidden', unit };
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
): Hint | null {
  const correct = values.map((v, i) => (v === solution[i] ? v : 0));
  const g = createCandidateGrid(correct);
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
  for (let c = 0; c < CELL_COUNT; c++) {
    if (correct[c] === 0) return hint(c, { single: null, after: null });
  }
  return null;
}
