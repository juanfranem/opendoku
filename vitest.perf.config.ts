// Speed budgets (`npm run perf`): kept apart from the unit tests because they take a while.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/perf/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
