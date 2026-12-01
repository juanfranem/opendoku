import { describe, expect, it } from 'vitest';
import { generate } from '../../src/domain/generator';
import {
  DRILL_SEEDS,
  LEARN_TECHNIQUES,
  drillSeed,
  findExample,
  pickDrillSeed,
  techniqueLevel,
} from '../../src/domain/learn';

describe('technique drills', () => {
  // Guards DRILL_SEEDS: a generator change that breaks one fails here.
  it.each(LEARN_TECHNIQUES)(
    'has ten puzzles that need %s',
    (technique) => {
      const seeds = DRILL_SEEDS[technique];
      expect(new Set(seeds).size).toBe(10);
      for (const n of seeds) {
        const puzzle = generate(techniqueLevel(technique), drillSeed(technique, n));
        expect(findExample(puzzle.givens, technique), `drill seed ${n}`).not.toBeNull();
      }
    },
    120_000,
  );

  it('picks another drill than the one just played', () => {
    const first = pickDrillSeed('xWing', () => 0);
    expect(first).toBe('drill:xWing:9');
    for (const r of [0, 0.5, 0.99]) expect(pickDrillSeed('xWing', () => r, first)).not.toBe(first);
  });
});
