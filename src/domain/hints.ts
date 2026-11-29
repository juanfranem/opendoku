import { CELL_COUNT } from './board';
import { createCandidateGrid } from './solver/candidates';
import { applyStep, nextStep } from './solver/logical';

/**
 * Picks the cell a human would most easily solve next, ignoring wrong entries.
 * Falls back to the first empty or wrong cell if logic gets stuck.
 */
export function nextHintCell(
  values: readonly number[],
  solution: readonly number[],
): number | null {
  const correct = values.map((v, i) => (v === solution[i] ? v : 0));
  const g = createCandidateGrid(correct);
  for (let step = nextStep(g); step; step = nextStep(g)) {
    const placement = step.placements[0];
    if (placement) return placement.cell;
    applyStep(g, step);
  }
  for (let cell = 0; cell < CELL_COUNT; cell++) if (correct[cell] === 0) return cell;
  return null;
}
