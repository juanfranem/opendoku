import { describe, expect, it } from 'vitest';
import {
  completedDailyDates,
  dailyChallenge,
  dailyStreak,
  localDateKey,
} from '../../src/domain/daily';
import type { GameRecord } from '../../src/domain/records';
import { computeStats } from '../../src/domain/statistics';

let n = 0;
function record(partial: Partial<GameRecord>): GameRecord {
  n++;
  return {
    id: `r${n}`,
    difficulty: 'easy',
    result: 'won',
    elapsedMs: 60_000,
    mistakes: 0,
    hintsUsed: 0,
    source: { kind: 'random' },
    finishedAt: `2026-11-${String(n).padStart(2, '0')}T10:00:00.000Z`,
    ...partial,
  };
}

describe('computeStats', () => {
  it('handles no games', () => {
    expect(computeStats([])).toMatchObject({
      played: 0,
      won: 0,
      winRate: null,
      averageMs: null,
      bestMs: null,
      currentStreak: 0,
      bestStreak: 0,
    });
  });

  it('aggregates results, times and streaks in chronological order', () => {
    const records = [
      record({ elapsedMs: 100_000, hintsUsed: 1 }),
      record({ elapsedMs: 80_000, mistakes: 2 }),
      record({ result: 'lost', elapsedMs: 30_000, mistakes: 3 }),
      record({ elapsedMs: 120_000 }),
    ];
    const stats = computeStats([...records].reverse()); // input order must not matter
    expect(stats).toEqual({
      played: 4,
      won: 3,
      winRate: 0.75,
      totalMs: 330_000,
      averageMs: 100_000,
      bestMs: 80_000,
      currentStreak: 1,
      bestStreak: 2,
      hintsUsed: 1,
      mistakes: 5,
    });
  });

  it('filters by difficulty', () => {
    const records = [record({ difficulty: 'hard' }), record({ difficulty: 'easy' })];
    expect(computeStats(records, 'hard').played).toBe(1);
    expect(computeStats(records, 'expert').played).toBe(0);
  });
});

describe('daily challenge', () => {
  it('uses the local calendar date', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('derives difficulty from the weekday and seed from the date', () => {
    expect(dailyChallenge('2026-11-29')).toEqual({
      date: '2026-11-29',
      difficulty: 'expert', // Sunday
      seed: 'daily:2026-11-29',
    });
    expect(dailyChallenge('2026-11-30').difficulty).toBe('easy'); // Monday
    expect(dailyChallenge('2026-12-04').difficulty).toBe('hard'); // Friday
  });

  it('collects only won daily challenges', () => {
    const records = [
      record({ source: { kind: 'daily', date: '2026-11-01' } }),
      record({ source: { kind: 'daily', date: '2026-11-02' }, result: 'lost' }),
      record({ source: { kind: 'random' } }),
    ];
    expect([...completedDailyDates(records)]).toEqual(['2026-11-01']);
  });

  it('counts streaks across months and keeps today’s streak alive until it ends', () => {
    const done = new Set(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-03', '2026-11-04']);
    expect(dailyStreak(done, '2026-11-04')).toEqual({ current: 2, best: 3 });
    // Today not played yet: the streak up to yesterday still counts.
    expect(dailyStreak(done, '2026-11-05')).toEqual({ current: 2, best: 3 });
    // A full day missed breaks it.
    expect(dailyStreak(done, '2026-11-06')).toEqual({ current: 0, best: 3 });
    expect(dailyStreak(new Set(), '2026-11-06')).toEqual({ current: 0, best: 0 });
  });
});
