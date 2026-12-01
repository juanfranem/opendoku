import type { Difficulty } from './difficulty';
import type { GameSource } from './game';
import type { Technique } from './solver/techniques';

/** One finished game (won or lost), kept for results and statistics. */
export interface GameRecord {
  id: string;
  difficulty: Difficulty;
  result: 'won' | 'lost';
  elapsedMs: number;
  mistakes: number;
  hintsUsed: number;
  /** The technique behind each hint used; absent in records made before it was kept. */
  hintTechniques?: Technique[];
  source: GameSource;
  finishedAt: string;
}
