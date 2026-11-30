/**
 * Achievements are derived from finished-game records, never stored: they need
 * no migration, survive backups, and include games played before they existed.
 */
import { completedDailyDates, dailyStreak } from './daily';
import { DIFFICULTIES, type Difficulty } from './difficulty';
import type { GameRecord } from './records';
import { computeStats } from './statistics';

export const ACHIEVEMENTS = [
  'firstWin',
  'wins10',
  'wins50',
  'wins100',
  'winStreak5',
  'flawless',
  'pureLogic',
  'quick',
  'master',
  'legend',
  'allLevels',
  'daily1',
  'daily7',
  'daily30',
  'custom',
] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];

export interface AchievementStatus {
  id: AchievementId;
  /** Progress towards `target`, capped at it. */
  progress: number;
  target: number;
  unlocked: boolean;
}

const QUICK_MS = 10 * 60_000;
const HARDEST: readonly Difficulty[] = ['hard', 'expert', 'extreme'];
/** All-rounder covers Novice to Expert, so adding Extreme did not take it away from anyone. */
const CORE_LEVELS = DIFFICULTIES.filter((d) => d !== 'extreme');

/** Facts computed once per evaluation and shared by every achievement. */
function facts(records: readonly GameRecord[]) {
  const wins = records.filter((r) => r.result === 'won');
  const clean = wins.filter((r) => r.mistakes === 0 && r.hintsUsed === 0);
  const daily = completedDailyDates(records);
  return {
    wins: wins.length,
    bestWinStreak: computeStats(records).bestStreak,
    flawless: clean.length,
    pureLogic: clean.filter((r) => HARDEST.includes(r.difficulty)).length,
    quick: wins.filter((r) => !['novice', 'easy'].includes(r.difficulty) && r.elapsedMs < QUICK_MS)
      .length,
    master: wins.filter((r) => r.difficulty === 'expert').length,
    legend: wins.filter((r) => r.difficulty === 'extreme').length,
    levels: CORE_LEVELS.filter((d) => wins.some((r) => r.difficulty === d)).length,
    daily: daily.size,
    // The best run does not depend on "today".
    bestDailyStreak: dailyStreak(daily, '1970-01-01').best,
    custom: wins.filter((r) => r.source.kind === 'custom').length,
  };
}

type Facts = ReturnType<typeof facts>;

const RULES: Readonly<Record<AchievementId, { target: number; value: (f: Facts) => number }>> = {
  firstWin: { target: 1, value: (f) => f.wins },
  wins10: { target: 10, value: (f) => f.wins },
  wins50: { target: 50, value: (f) => f.wins },
  wins100: { target: 100, value: (f) => f.wins },
  winStreak5: { target: 5, value: (f) => f.bestWinStreak },
  flawless: { target: 1, value: (f) => f.flawless },
  pureLogic: { target: 1, value: (f) => f.pureLogic },
  quick: { target: 1, value: (f) => f.quick },
  master: { target: 1, value: (f) => f.master },
  legend: { target: 1, value: (f) => f.legend },
  allLevels: { target: CORE_LEVELS.length, value: (f) => f.levels },
  daily1: { target: 1, value: (f) => f.daily },
  daily7: { target: 7, value: (f) => f.bestDailyStreak },
  daily30: { target: 30, value: (f) => f.bestDailyStreak },
  custom: { target: 1, value: (f) => f.custom },
};

export function achievements(records: readonly GameRecord[]): AchievementStatus[] {
  const f = facts(records);
  return ACHIEVEMENTS.map((id) => {
    const { target, value } = RULES[id];
    const progress = Math.min(value(f), target);
    return { id, progress, target, unlocked: progress >= target };
  });
}

/** Achievements unlocked by adding `record` to `before`. */
export function newlyUnlocked(before: readonly GameRecord[], record: GameRecord): AchievementId[] {
  const had = new Set(
    achievements(before)
      .filter((a) => a.unlocked)
      .map((a) => a.id),
  );
  return achievements([...before, record])
    .filter((a) => a.unlocked && !had.has(a.id))
    .map((a) => a.id);
}
