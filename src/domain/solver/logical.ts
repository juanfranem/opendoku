import { CELL_COUNT, GEOMETRY, type Geometry } from '../board';
import { createCandidateGrid, eliminateDigit, placeDigit, type CandidateGrid } from './candidates';
import { TECHNIQUES, TECHNIQUE_TIER, type Step, type Technique } from './techniques';

export function nextStep(g: CandidateGrid): Step | null {
  for (const [, find] of TECHNIQUES) {
    const found = find(g);
    if (found) return found;
  }
  return null;
}

export function applyStep(g: CandidateGrid, step: Step): void {
  for (const { cell, digit } of step.eliminations) eliminateDigit(g, cell, digit);
  for (const { cell, digit } of step.placements) placeDigit(g, cell, digit);
}

export interface Grade {
  /** True when the implemented techniques solve the puzzle without guessing. */
  solved: boolean;
  /** Hardest technique tier needed (0 if nothing was needed). */
  maxTier: number;
  steps: number;
  techniques: Partial<Record<Technique, number>>;
  /** Final values (complete when `solved`). */
  values: number[];
}

/** Solves like a human, always using the easiest technique available, and reports what was needed. */
export function grade(values: ArrayLike<number>, geometry: Geometry = GEOMETRY.classic): Grade {
  const g = createCandidateGrid(values, geometry);
  const techniques: Partial<Record<Technique, number>> = {};
  let maxTier = 0;
  let steps = 0;
  for (let s = nextStep(g); s; s = nextStep(g)) {
    applyStep(g, s);
    steps++;
    techniques[s.technique] = (techniques[s.technique] ?? 0) + 1;
    maxTier = Math.max(maxTier, TECHNIQUE_TIER[s.technique]);
  }
  const solved = g.values.every((v) => v !== 0) && g.values.length === CELL_COUNT;
  return { solved, maxTier, steps, techniques, values: Array.from(g.values) };
}
