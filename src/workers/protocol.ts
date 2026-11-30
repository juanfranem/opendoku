import type { Variant } from '../domain/board';
import type { Difficulty } from '../domain/difficulty';
import type { Puzzle } from '../domain/generator';

export interface GenerateRequest {
  id: number;
  difficulty: Difficulty;
  seed: string;
  variant: Variant;
}

export type GenerateResponse = { id: number; puzzle: Puzzle } | { id: number; error: string };
