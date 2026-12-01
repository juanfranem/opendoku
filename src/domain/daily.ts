/**
 * Daily challenge: one puzzle per calendar day, identical for every player on
 * the same generator version because the seed is derived from the date.
 */
import type { Variant } from './board';
import type { Difficulty } from './difficulty';
import type { GameRecord } from './records';

/** Indexed by Date#getDay(): Sunday first. Easier early in the week, Expert on Sunday. */
const DIFFICULTY_BY_WEEKDAY: readonly Difficulty[] = [
  'expert',
  'easy',
  'easy',
  'medium',
  'medium',
  'hard',
  'hard',
];

export interface DailyChallenge {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  difficulty: Difficulty;
  seed: string;
}

/** The device's local calendar date as YYYY-MM-DD. */
export function localDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses YYYY-MM-DD as a calendar day (UTC midnight, so day arithmetic ignores DST). */
function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** The day of the first daily challenge, number 1; later days count up from it. */
const FIRST_DAILY = '2026-11-29';

/** The challenge's number, the same for every player ("Daily #3"), for sharing. */
export const dailyNumber = (date: string): number => dayNumber(date) - dayNumber(FIRST_DAILY) + 1;

export function dailyChallenge(date: string): DailyChallenge {
  const weekday = new Date(dayNumber(date) * 86_400_000).getUTCDay();
  return { date, difficulty: DIFFICULTY_BY_WEEKDAY[weekday]!, seed: `daily:${date}` };
}

/** The week of the first weekly challenge (a Monday), number 1. */
const FIRST_WEEKLY = '2026-11-30';

/**
 * Weekly challenges rotate through 9 × 9 variants, so each week feels different.
 * Jigsaw is left out: its harder puzzles can take a minute to generate.
 */
const WEEKLY_VARIANTS: readonly Variant[] = ['diagonal', 'windoku', 'classic'];

export interface WeeklyChallenge {
  /** The Monday the week starts on, YYYY-MM-DD. */
  week: string;
  /** The same for every player ("Weekly #3"), for sharing. */
  number: number;
  variant: Variant;
  difficulty: Difficulty;
  seed: string;
}

/**
 * Weekly challenge (D-025): one Hard puzzle per week, Monday to Sunday on the
 * device's calendar, identical for every player on the same generator version.
 */
export function weeklyChallenge(date: string): WeeklyChallenge {
  const day = dayNumber(date);
  // Day 0 (1970-01-01) was a Thursday: shift so weeks start on Monday.
  const monday = day - ((day + 3) % 7);
  const week = new Date(monday * 86_400_000).toISOString().slice(0, 10);
  const number = (monday - dayNumber(FIRST_WEEKLY)) / 7 + 1;
  const n = WEEKLY_VARIANTS.length;
  const variant = WEEKLY_VARIANTS[(((number - 1) % n) + n) % n]!;
  return { week, number, variant, difficulty: 'hard', seed: `weekly:${week}` };
}

/** Dates (YYYY-MM-DD) of daily challenges that were won. */
export function completedDailyDates(records: readonly GameRecord[]): Set<string> {
  return new Set(
    records.flatMap((r) =>
      r.source.kind === 'daily' && r.result === 'won' ? [r.source.date] : [],
    ),
  );
}

export interface DailyStreak {
  current: number;
  best: number;
}

/**
 * Consecutive completed days. The current streak counts back from today, or
 * from yesterday if today's challenge is not done yet (so it is not lost mid-day).
 */
export function dailyStreak(completed: ReadonlySet<string>, today: string): DailyStreak {
  const days = [...completed].map(dayNumber).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  days.forEach((day, i) => {
    run = i > 0 && day === days[i - 1]! + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });

  const set = new Set(days);
  let cursor = dayNumber(today);
  if (!set.has(cursor)) cursor--;
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor--;
  }
  return { current, best };
}
