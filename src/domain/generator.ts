import { GEOMETRY, type Geometry, type Variant } from './board';
import { LEVELS, levelsFor, type Difficulty } from './difficulty';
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
  /** Absent for classic puzzles (D-019). */
  variant?: Variant;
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
function dig(
  solution: number[],
  maxTier: number,
  minGivens: number,
  rng: Rng,
  geometry: Geometry,
): Candidate {
  const givens = [...solution];
  let count = geometry.cellCount;
  let current = grade(givens, geometry);

  const tryRemove = (cells: readonly number[]): void => {
    if (count - cells.length < minGivens || cells.some((c) => givens[c] === 0)) return;
    const saved = cells.map((c) => givens[c]!);
    for (const c of cells) givens[c] = 0;
    const result = grade(givens, geometry);
    if (result.solved && result.maxTier <= maxTier) {
      count -= cells.length;
      current = result;
    } else {
      cells.forEach((c, i) => (givens[c] = saved[i]!));
    }
  };

  // Each cell with its mirror through the centre (the centre cell alone on odd boards).
  for (const cell of rng.shuffle([...Array(Math.ceil(geometry.cellCount / 2)).keys()])) {
    const mirror = geometry.cellCount - 1 - cell;
    tryRemove(cell === mirror ? [cell] : [cell, mirror]);
  }
  if (current.maxTier < maxTier) {
    for (const cell of rng.shuffle([...Array(geometry.cellCount).keys()])) tryRemove([cell]);
  }
  return { givens, maxTier: current.maxTier, steps: current.steps };
}

function nearestLevel(difficulty: Difficulty, variant: Variant) {
  const offered = Object.values(levelsFor(variant));
  return offered.at(-1) ?? LEVELS[difficulty];
}

/**
 * Generates a puzzle whose hardest required technique matches the difficulty.
 * Deterministic: the same seed and difficulty always give the same puzzle.
 */
export function generate(
  difficulty: Difficulty,
  seed: string,
  variant: Variant = 'classic',
): Puzzle {
  // A level a variant does not offer falls back to the nearest one it does (D-020).
  const { tier, minGivens } = levelsFor(variant)[difficulty] ?? nearestLevel(difficulty, variant);
  const geometry = GEOMETRY[variant];
  // Classic puzzles carry no variant, so they stay exactly as before.
  const extra = variant === 'classic' ? {} : { variant };
  let closest: (Candidate & { solution: number[] }) | null = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const rng = createRng(`${seed}#${attempt}`);
    const solution = solve(new Array<number>(geometry.cellCount).fill(0), rng, variant)!;
    const candidate = dig(solution, tier, minGivens, rng, geometry);
    if (candidate.maxTier === tier) {
      const generatorVersion = GENERATOR_VERSION;
      return { ...candidate, solution, difficulty, seed, generatorVersion, ...extra };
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
    ...extra,
  };
}
