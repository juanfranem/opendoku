import type { Difficulty } from './difficulty';
import type { GameSource } from './game';

/** One finished game (won or lost), kept for results and statistics. */
export interface GameRecord {
  id: string;
  difficulty: Difficulty;
  result: 'won' | 'lost';
  elapsedMs: number;
  mistakes: number;
  hintsUsed: number;
  source: GameSource;
  finishedAt: string;
}
