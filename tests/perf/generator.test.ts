// Speed budget of the puzzle generator (`npm run perf`, run in CI, not in `npm test`).
// Fixed seeds make the work identical on every run, so only the machine speed varies.
// Budgets are about 4× the time on a desktop: they catch real slowdowns, not noise.
import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, type Difficulty } from '../../src/domain/difficulty';
import { generate } from '../../src/domain/generator';

const SEEDS = Array.from({ length: 9 }, (_, i) => `perf-${i}`);

/** Total milliseconds allowed to generate all SEEDS at each difficulty. */
const BUDGET_MS: Record<Difficulty, number> = {
  novice: 500,
  easy: 600,
  medium: 3_000,
  hard: 16_000,
  expert: 8_000,
  extreme: 12_000,
};

describe('generator speed', () => {
  it.each(DIFFICULTIES)('%s stays within its budget', (difficulty) => {
    const start = performance.now();
    for (const seed of SEEDS) generate(difficulty, seed);
    const elapsed = performance.now() - start;
    expect(elapsed, `${difficulty}: ${Math.round(elapsed)} ms`).toBeLessThan(BUDGET_MS[difficulty]);
  });
});
