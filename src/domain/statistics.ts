import { localDateKey } from './daily';
import type { Difficulty } from './difficulty';
import type { GameRecord } from './records';
import { TECHNIQUE_TIER, type Technique } from './solver/techniques';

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

/** Games of one difficulty (or all), oldest first. */
function chronological(records: readonly GameRecord[], difficulty?: Difficulty): GameRecord[] {
  return records
    .filter((r) => !difficulty || r.difficulty === difficulty)
    .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
}

/** Aggregates finished games, optionally for a single difficulty. */
export function computeStats(records: readonly GameRecord[], difficulty?: Difficulty): Stats {
  const games = chronological(records, difficulty);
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

export interface StuckTechnique {
  technique: Technique;
  /** Hints used that stood for this technique. */
  hints: number;
}

/** "Where I get stuck": the techniques behind the hints used, most hinted first. */
export function stuckTechniques(
  records: readonly GameRecord[],
  difficulty?: Difficulty,
): StuckTechnique[] {
  const counts = new Map<Technique, number>();
  for (const r of chronological(records, difficulty))
    for (const technique of r.hintTechniques ?? [])
      counts.set(technique, (counts.get(technique) ?? 0) + 1);
  return [...counts]
    .map(([technique, hints]) => ({ technique, hints }))
    .sort((a, b) => b.hints - a.hints || TECHNIQUE_TIER[a.technique] - TECHNIQUE_TIER[b.technique]);
}

/** One bar of a statistics chart. */
export interface ChartPoint {
  /** finishedAt for a game, the week's Monday (YYYY-MM-DD) for a week. */
  key: string;
  value: number;
}

/** Solve times of the latest won games, oldest first. */
export function recentWinTimes(
  records: readonly GameRecord[],
  difficulty?: Difficulty,
  limit = 20,
): ChartPoint[] {
  return chronological(records, difficulty)
    .filter((r) => r.result === 'won')
    .slice(-limit)
    .map((r) => ({ key: r.finishedAt, value: r.elapsedMs }));
}

/** Local date (YYYY-MM-DD) of the Monday starting the week that contains `date`. */
export function weekStart(date: Date): string {
  const offset = (date.getDay() + 6) % 7;
  return localDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset));
}

/** Finished games per week (Monday to Sunday) for the last `weeks` weeks up to `now`, oldest first. */
export function gamesPerWeek(
  records: readonly GameRecord[],
  now: Date,
  difficulty?: Difficulty,
  weeks = 8,
): ChartPoint[] {
  const counts = new Map<string, number>();
  for (const r of chronological(records, difficulty)) {
    const key = weekStart(new Date(r.finishedAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: weeks }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * (weeks - 1 - i));
    const key = weekStart(day);
    return { key, value: counts.get(key) ?? 0 };
  });
}
