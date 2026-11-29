import { CELL_COUNT } from './board';
import { LEVELS, type Difficulty } from './difficulty';
import { createRng, type Rng } from './random';
import { solve } from './solver/bruteforce';
import { grade } from './solver/logical';

/**
 * Bump whenever the puzzle produced for a given seed changes.
 * Daily challenges are identical only between devices on the same version.
 */
export const GENERATOR_VERSION = 1;

const MAX_ATTEMPTS = 200;

export interface Puzzle {
  givens: number[];
  solution: number[];
  difficulty: Difficulty;
  seed: string;
  generatorVersion: number;
  /** Logical steps needed to solve; higher is longer within the same level. */
  steps: number;
}

interface Candidate {
  givens: number[];
  maxTier: number;
  steps: number;
}

/**
 * Removes clues while the puzzle stays solvable by techniques no harder than
 * `maxTier` (logical solvability implies a unique solution). Clues are removed
 * in symmetric pairs first for a pleasant look; if that does not reach the
 * target tier, single clues are removed too.
 */
function dig(solution: number[], maxTier: number, minGivens: number, rng: Rng): Candidate {
  const givens = [...solution];
  let count = CELL_COUNT;
  let current = grade(givens);

  const tryRemove = (cells: readonly number[]): void => {
    if (count - cells.length < minGivens || cells.some((c) => givens[c] === 0)) return;
    const saved = cells.map((c) => givens[c]!);
    for (const c of cells) givens[c] = 0;
    const result = grade(givens);
    if (result.solved && result.maxTier <= maxTier) {
      count -= cells.length;
      current = result;
    } else {
      cells.forEach((c, i) => (givens[c] = saved[i]!));
    }
  };

  for (const cell of rng.shuffle([...Array(41).keys()])) {
    const mirror = CELL_COUNT - 1 - cell;
    tryRemove(cell === mirror ? [cell] : [cell, mirror]);
  }
  if (current.maxTier < maxTier) {
    for (const cell of rng.shuffle([...Array(CELL_COUNT).keys()])) tryRemove([cell]);
  }
  return { givens, maxTier: current.maxTier, steps: current.steps };
}

/**
 * Generates a puzzle whose hardest required technique matches the difficulty.
 * Deterministic: the same seed and difficulty always give the same puzzle.
 */
export function generate(difficulty: Difficulty, seed: string): Puzzle {
  const { tier, minGivens } = LEVELS[difficulty];
  let closest: (Candidate & { solution: number[] }) | null = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const rng = createRng(`${seed}#${attempt}`);
    const solution = solve(new Array<number>(CELL_COUNT).fill(0), rng)!;
    const candidate = dig(solution, tier, minGivens, rng);
    if (candidate.maxTier === tier) {
      return { ...candidate, solution, difficulty, seed, generatorVersion: GENERATOR_VERSION };
    }
    if (!closest || candidate.maxTier > closest.maxTier) closest = { ...candidate, solution };
  }

  // Extremely unlikely; still return a valid unique puzzle, just slightly easier than requested.
  return {
    givens: closest!.givens,
    solution: closest!.solution,
    steps: closest!.steps,
    difficulty,
    seed,
    generatorVersion: GENERATOR_VERSION,
  };
}
