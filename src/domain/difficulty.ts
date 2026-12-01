export const DIFFICULTIES = ['novice', 'easy', 'medium', 'hard', 'expert', 'extreme'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export interface DifficultyLevel {
  /** Hardest technique tier the puzzle must require (see TECHNIQUE_TIER). */
  tier: number;
  /** Digging stops at this many givens, keeping easy levels gentle. */
  minGivens: number;
}

export const LEVELS: Readonly<Record<Difficulty, DifficultyLevel>> = {
  novice: { tier: 1, minGivens: 40 },
  easy: { tier: 2, minGivens: 34 },
  medium: { tier: 3, minGivens: 28 },
  hard: { tier: 4, minGivens: 22 },
  expert: { tier: 5, minGivens: 17 },
  extreme: { tier: 6, minGivens: 17 },
};

/**
 * Levels offered on the 6 × 6 board (D-020): fewer cells, so fewer clues, and
 * singles only. Harder techniques rarely apply on so small a board, so Medium
 * is Easy with fewer clues.
 */
const SIX_LEVELS: Partial<Record<Difficulty, DifficultyLevel>> = {
  novice: { tier: 1, minGivens: 18 },
  easy: { tier: 2, minGivens: 14 },
  medium: { tier: 2, minGivens: 10 },
};

/** The difficulty levels of a variant: every level, or the gentler ones on the 6 × 6 board. */
export function levelsFor(variant: string): Partial<Record<Difficulty, DifficultyLevel>> {
  return variant === 'six' ? SIX_LEVELS : LEVELS;
}

export const difficultiesFor = (variant: string): Difficulty[] =>
  DIFFICULTIES.filter((d) => levelsFor(variant)[d] !== undefined);

export const isDifficulty = (value: unknown): value is Difficulty =>
  typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value);
