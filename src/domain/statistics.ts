import type { Difficulty } from './difficulty';
import type { GameRecord } from './records';

export interface Stats {
  played: number;
  won: number;
  /** 0..1, or null when nothing was played. */
  winRate: number | null;
  totalMs: number;
  /** Average and best time over won games only. */
  averageMs: number | null;
  bestMs: number | null;
  /** Consecutive wins ending with the latest game. */
  currentStreak: number;
  bestStreak: number;
  hintsUsed: number;
  mistakes: number;
}

/** Aggregates finished games, optionally for a single difficulty. */
export function computeStats(records: readonly GameRecord[], difficulty?: Difficulty): Stats {
  const games = records
    .filter((r) => !difficulty || r.difficulty === difficulty)
    .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  const wins = games.filter((r) => r.result === 'won');

  let streak = 0;
  let bestStreak = 0;
  for (const game of games) {
    streak = game.result === 'won' ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
  }

  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const winTimes = wins.map((r) => r.elapsedMs);
  return {
    played: games.length,
    won: wins.length,
    winRate: games.length ? wins.length / games.length : null,
    totalMs: sum(games.map((r) => r.elapsedMs)),
    averageMs: wins.length ? sum(winTimes) / wins.length : null,
    bestMs: wins.length ? Math.min(...winTimes) : null,
    currentStreak: streak,
    bestStreak,
    hintsUsed: sum(games.map((r) => r.hintsUsed)),
    mistakes: sum(games.map((r) => r.mistakes)),
  };
}
