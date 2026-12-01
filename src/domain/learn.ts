/**
 * Worked examples for the Learn techniques screen. Each technique has a fixed
 * seed whose generated puzzle needs it, so examples are produced on the device
 * (nothing bundled) and are the same for every player on a generator version.
 */
import { CELL_COUNT, digitBit } from './board';
import { DIFFICULTIES, LEVELS, type Difficulty } from './difficulty';
import { createGame, type GameState } from './game';
import type { Puzzle } from './generator';
import { createCandidateGrid } from './solver/candidates';
import { applyStep, nextStep } from './solver/logical';
import { TECHNIQUES, TECHNIQUE_TIER, type Step, type Technique } from './solver/techniques';

/** Every technique, from easiest to hardest (the order the solver tries them). */
export const LEARN_TECHNIQUES: readonly Technique[] = TECHNIQUES.map(([technique]) => technique);

/** The first level that needs the technique. */
export const techniqueLevel = (technique: Technique): Difficulty =>
  DIFFICULTIES.find((d) => LEVELS[d].tier === TECHNIQUE_TIER[technique])!;

/**
 * n in the seed `learn:<technique>:<n>`: the first n whose puzzle (at the
 * technique's level) needs the technique. A test checks every entry, so a
 * generator change that breaks one is caught; pick the new n it reports.
 */
export const EXAMPLE_SEEDS: Readonly<Record<Technique, number>> = {
  nakedSingle: 0,
  hiddenSingle: 0,
  lockedCandidates: 0,
  nakedPair: 4,
  hiddenPair: 0,
  nakedTriple: 9,
  hiddenTriple: 46,
  xWing: 7,
  swordfish: 1,
  xyWing: 0,
  xyzWing: 0,
  simpleColoring: 0,
};

export const exampleSeed = (technique: Technique): string =>
  `learn:${technique}:${EXAMPLE_SEEDS[technique]}`;

export interface TechniqueExample {
  /** Placed digits at that point (givens plus the solver's earlier placements). */
  values: number[];
  /** Remaining candidates per cell (bitmask), as full notes. */
  candidates: number[];
  step: Step;
}

/**
 * The example as a read-only game for the board view: placed digits look like
 * givens, candidates are the notes, and simple-colouring groups are colour marks.
 */
export function exampleGame(example: TechniqueExample, puzzle: Puzzle): GameState {
  const game = createGame({
    id: 'example',
    puzzle: { ...puzzle, givens: [...example.values] },
    now: new Date(0).toISOString(),
  });
  const colors = new Array<number>(CELL_COUNT).fill(0);
  example.step.colors?.forEach((group, i) => group.forEach((cell) => (colors[cell] = i + 1)));
  return { ...game, notes: [...example.candidates], colors };
}

/** Candidates the step removes, as a bitmask per cell. */
export function eliminationMasks(step: Step): number[] {
  const masks = new Array<number>(CELL_COUNT).fill(0);
  for (const { cell, digit } of step.eliminations) masks[cell]! |= digitBit(digit);
  return masks;
}

/** The step's single digit, when all its placements and eliminations share one. */
export function stepDigit(step: Step): number | null {
  const digits = new Set([...step.placements, ...step.eliminations].map((c) => c.digit));
  return digits.size === 1 ? [...digits][0]! : null;
}

/**
 * n in the seeds `drill:<technique>:<n>` of the technique drills: puzzles at the
 * technique's level whose solving path needs the technique. Found ahead of time,
 * like the examples, because searching on the device can take a minute for the
 * rarer techniques. A test checks every entry.
 */
export const DRILL_SEEDS: Readonly<Record<Technique, readonly number[]>> = {
  nakedSingle: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  hiddenSingle: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  lockedCandidates: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  nakedPair: [0, 1, 2, 5, 6, 14, 18, 29, 31, 35],
  hiddenPair: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10],
  nakedTriple: [2, 28, 44, 47, 54, 59, 69, 76, 96, 107],
  hiddenTriple: [32, 107, 118, 207, 227, 269, 281, 290, 306, 344],
  xWing: [9, 10, 17, 18, 25, 35, 40, 57, 80, 88],
  swordfish: [15, 21, 39, 46, 59, 68, 79, 89, 119, 122],
  xyWing: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  xyzWing: [9, 11, 13, 15, 17, 21, 25, 40, 48, 52],
  simpleColoring: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10],
};

export const drillSeed = (technique: Technique, n: number): string => `drill:${technique}:${n}`;

/** A random drill seed of the technique, other than `previous` (the drill just played). */
export function pickDrillSeed(
  technique: Technique,
  random: () => number,
  previous?: string,
): string {
  const seeds = DRILL_SEEDS[technique].map((n) => drillSeed(technique, n));
  const choices = seeds.length > 1 ? seeds.filter((s) => s !== previous) : seeds;
  return choices[Math.floor(random() * choices.length)]!;
}

/** The first position on the human solving path of `givens` where `technique` is the easiest step. */
export function findExample(
  givens: readonly number[],
  technique: Technique,
): TechniqueExample | null {
  const g = createCandidateGrid(givens);
  for (let s = nextStep(g); s; s = nextStep(g)) {
    if (s.technique === technique) {
      return { values: Array.from(g.values), candidates: Array.from(g.cands), step: s };
    }
    applyStep(g, s);
  }
  return null;
}
