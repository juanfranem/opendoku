import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../../src/domain/difficulty';
import { GENERATOR_VERSION, generate } from '../../src/domain/generator';
import snapshot from './puzzle-snapshot.json';

/**
 * Daily challenges must stay the same for everyone on a generator version.
 * If this fails, the generator's output changed: either undo that, or bump
 * GENERATOR_VERSION and regenerate the snapshot on purpose.
 */
describe('puzzle snapshot', () => {
  it('is for the current generator version', () => {
    expect(GENERATOR_VERSION).toBe(1);
  });

  it.each(snapshot)(
    '$seed ($difficulty) is unchanged',
    ({ seed, difficulty, givens }) => {
      expect(generate(difficulty as Difficulty, seed).givens.join('')).toBe(givens);
    },
    30_000,
  );
});
