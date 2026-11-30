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

export const isDifficulty = (value: unknown): value is Difficulty =>
  typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value);
