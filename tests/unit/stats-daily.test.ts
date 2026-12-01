import { describe, expect, it } from 'vitest';
import {
  completedDailyDates,
  dailyChallenge,
  dailyNumber,
  dailyStreak,
  localDateKey,
  weeklyChallenge,
} from '../../src/domain/daily';
import type { GameRecord } from '../../src/domain/records';
import {
  computeStats,
  gamesPerWeek,
  recentWinTimes,
  stuckTechniques,
  weekStart,
} from '../../src/domain/statistics';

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

describe('where I get stuck', () => {
  it('counts the techniques behind hints, most hinted first, easier first on ties', () => {
    const records = [
      record({ hintTechniques: ['xWing', 'nakedPair'] }),
      record({ difficulty: 'hard', hintTechniques: ['xWing', 'hiddenSingle'] }),
      // Records made before techniques were kept count nothing.
      record({ hintsUsed: 2 }),
    ];
    expect(stuckTechniques(records)).toEqual([
      { technique: 'xWing', hints: 2 },
      { technique: 'hiddenSingle', hints: 1 },
      { technique: 'nakedPair', hints: 1 },
    ]);
    expect(stuckTechniques(records, 'hard').map((s) => s.technique)).toEqual([
      'hiddenSingle',
      'xWing',
    ]);
  });
});

describe('statistics charts', () => {
  const at = (day: number, partial: Partial<GameRecord> = {}) =>
    record({ finishedAt: `2026-11-${String(day).padStart(2, '0')}T10:00:00.000Z`, ...partial });

  it('lists the latest win times, oldest first', () => {
    const records = [
      at(3, { elapsedMs: 3 }),
      at(1, { elapsedMs: 1 }),
      at(2, { result: 'lost', elapsedMs: 2 }),
      at(4, { elapsedMs: 4, difficulty: 'hard' }),
    ];
    expect(recentWinTimes(records).map((p) => p.value)).toEqual([1, 3, 4]);
    expect(recentWinTimes(records, undefined, 2).map((p) => p.value)).toEqual([3, 4]);
    expect(recentWinTimes(records, 'hard')).toEqual([
      { key: '2026-11-04T10:00:00.000Z', value: 4 },
    ]);
  });

  it('finds the Monday of a week', () => {
    expect(weekStart(new Date(2026, 10, 29))).toBe('2026-11-23'); // Sunday
    expect(weekStart(new Date(2026, 10, 30))).toBe('2026-11-30'); // Monday
    expect(weekStart(new Date(2027, 0, 1))).toBe('2026-12-28'); // across the year
  });

  it('counts games per week, including empty weeks', () => {
    const records = [
      at(2),
      at(8),
      at(9, { result: 'lost' }),
      at(25),
      at(26, { difficulty: 'hard' }),
    ];
    const now = new Date(2026, 10, 30, 12);
    expect(gamesPerWeek(records, now, undefined, 5)).toEqual([
      { key: '2026-11-02', value: 2 },
      { key: '2026-11-09', value: 1 },
      { key: '2026-11-16', value: 0 },
      { key: '2026-11-23', value: 2 },
      { key: '2026-11-30', value: 0 },
    ]);
    expect(gamesPerWeek(records, now, 'hard', 2).map((p) => p.value)).toEqual([1, 0]);
    expect(gamesPerWeek([], now)).toHaveLength(8);
  });
});

describe('daily challenge', () => {
  it('numbers the challenges from the first one, the same for everyone', () => {
    expect(dailyNumber('2026-11-29')).toBe(1);
    expect(dailyNumber('2026-12-01')).toBe(3);
    expect(dailyNumber('2027-11-29')).toBe(366);
  });

  it('gives one weekly challenge per Monday-to-Sunday week, rotating variants', () => {
    const monday = weeklyChallenge('2026-11-30');
    expect(monday).toEqual({
      week: '2026-11-30',
      number: 1,
      variant: 'diagonal',
      difficulty: 'hard',
      seed: 'weekly:2026-11-30',
    });
    expect(weeklyChallenge('2026-12-06')).toEqual(monday);
    expect(weeklyChallenge('2026-12-07')).toMatchObject({ number: 2, variant: 'windoku' });
    expect(weeklyChallenge('2026-12-16')).toMatchObject({ week: '2026-12-14', variant: 'classic' });
    expect(weeklyChallenge('2026-12-21').variant).toBe('diagonal');
    expect(weeklyChallenge('2026-11-23')).toMatchObject({ number: 0, variant: 'classic' });
  });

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
      record({ source: { kind: 'dailyPractice', date: '2026-11-03' } }), // practice never counts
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
