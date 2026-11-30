import { describe, expect, it } from 'vitest';
import { achievements, newlyUnlocked, type AchievementId } from '../../src/domain/achievements';
import type { GameRecord } from '../../src/domain/records';

let n = 0;
function record(partial: Partial<GameRecord> = {}): GameRecord {
  n++;
  return {
    id: `r${n}`,
    difficulty: 'easy',
    result: 'won',
    elapsedMs: 20 * 60_000,
    mistakes: 1,
    hintsUsed: 0,
    source: { kind: 'random' },
    finishedAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
    ...partial,
  };
}

const unlocked = (records: GameRecord[]) =>
  achievements(records)
    .filter((a) => a.unlocked)
    .map((a) => a.id);
const status = (records: GameRecord[], id: AchievementId) =>
  achievements(records).find((a) => a.id === id)!;

describe('achievements', () => {
  it('starts with everything locked', () => {
    expect(unlocked([])).toEqual([]);
  });

  it('counts wins with capped progress, and ignores losses', () => {
    const records = [...Array.from({ length: 12 }, () => record()), record({ result: 'lost' })];
    expect(unlocked(records)).toEqual(['firstWin', 'wins10', 'winStreak5']);
    expect(status(records, 'wins10')).toMatchObject({ progress: 10, target: 10 });
    expect(status(records, 'wins50')).toMatchObject({ progress: 12, unlocked: false });
  });

  it('recognises clean, quick, expert and custom wins', () => {
    expect(unlocked([record({ mistakes: 0 })])).toContain('flawless');
    expect(unlocked([record({ mistakes: 0 })])).not.toContain('pureLogic');
    expect(unlocked([record({ mistakes: 0, difficulty: 'hard' })])).toContain('pureLogic');
    // A hint spoils a clean win.
    expect(unlocked([record({ hintsUsed: 1, mistakes: 0 })])).toEqual(['firstWin']);
    expect(unlocked([record({ difficulty: 'medium', elapsedMs: 9 * 60_000 })])).toContain('quick');
    expect(unlocked([record({ difficulty: 'easy', elapsedMs: 60_000 })])).not.toContain('quick');
    expect(unlocked([record({ difficulty: 'expert' })])).toContain('master');
    expect(unlocked([record({ difficulty: 'extreme' })])).toContain('legend');
    expect(unlocked([record({ difficulty: 'extreme', mistakes: 0 })])).toContain('pureLogic');
    expect(unlocked([record({ source: { kind: 'custom' } })])).toContain('custom');
    expect(unlocked([record({ result: 'lost', difficulty: 'expert' })])).toEqual([]);
  });

  it('needs a win at every difficulty for all-rounder', () => {
    const levels = ['novice', 'easy', 'medium', 'hard'] as const;
    const records = levels.map((difficulty) => record({ difficulty }));
    expect(status(records, 'allLevels')).toMatchObject({ progress: 4, unlocked: false });
    expect(unlocked([...records, record({ difficulty: 'expert' })])).toContain('allLevels');
  });

  it('tracks the best run of daily challenges, practice excluded', () => {
    const day = (d: number, kind: 'daily' | 'dailyPractice' = 'daily') =>
      record({ source: { kind, date: `2026-03-${String(d).padStart(2, '0')}` } });
    const week = [1, 2, 3, 4, 5, 6, 7].map((d) => day(d));
    expect(unlocked(week)).toEqual(expect.arrayContaining(['daily1', 'daily7']));
    const withPractice = [...week.slice(0, 6), day(7, 'dailyPractice')];
    expect(status(withPractice, 'daily7')).toMatchObject({ progress: 6, unlocked: false });
  });

  it('reports what a new record unlocks', () => {
    expect(newlyUnlocked([], record({ mistakes: 0 }))).toEqual(['firstWin', 'flawless']);
    expect(newlyUnlocked([record()], record())).toEqual([]);
  });
});
