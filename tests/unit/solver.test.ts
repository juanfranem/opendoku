import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, LEVELS } from '../../src/domain/difficulty';
import { generate } from '../../src/domain/generator';
import { countSolutions, solve } from '../../src/domain/solver/bruteforce';
import { createCandidateGrid } from '../../src/domain/solver/candidates';
import { applyStep, grade, nextStep } from '../../src/domain/solver/logical';
import { TECHNIQUES, type Technique } from '../../src/domain/solver/techniques';
import { createRng } from '../../src/domain/random';
import { CLASSIC, isValidSolution } from './fixtures';

describe('brute-force solver', () => {
  it('solves a known puzzle', () => {
    expect(solve(CLASSIC.givens)).toEqual(CLASSIC.solution);
  });

  it('detects unique, multiple and impossible puzzles', () => {
    expect(countSolutions(CLASSIC.givens)).toBe(1);
    expect(countSolutions(new Array(81).fill(0))).toBe(2);
    const conflicting = [...CLASSIC.givens];
    conflicting[2] = 5; // second 5 in the first row
    expect(countSolutions(conflicting)).toBe(0);
    expect(solve(conflicting)).toBeNull();
  });

  it('builds random complete grids from a seed', () => {
    const grid = solve(new Array(81).fill(0), createRng('full'))!;
    expect(isValidSolution(grid)).toBe(true);
    expect(solve(new Array(81).fill(0), createRng('full'))).toEqual(grid);
  });
});

describe('logical solver', () => {
  it('solves a singles-only puzzle with easy techniques', () => {
    const result = grade(CLASSIC.givens);
    expect(result.solved).toBe(true);
    expect(result.values).toEqual(CLASSIC.solution);
    expect(result.maxTier).toBeLessThanOrEqual(2);
  });

  it('never eliminates or places a wrong digit, and uses every technique', () => {
    const used = new Set<Technique>();
    for (const difficulty of ['hard', 'expert', 'extreme'] as const) {
      for (let i = 0; i < 12; i++) {
        const puzzle = generate(difficulty, `soundness-${i}`);
        const g = createCandidateGrid(puzzle.givens);
        for (let s = nextStep(g); s; s = nextStep(g)) {
          used.add(s.technique);
          for (const { cell, digit } of s.eliminations) {
            expect(puzzle.solution[cell], `${s.technique} removed the answer`).not.toBe(digit);
          }
          for (const { cell, digit } of s.placements) {
            expect(puzzle.solution[cell], `${s.technique} placed a wrong digit`).toBe(digit);
          }
          applyStep(g, s);
        }
        expect(Array.from(g.values)).toEqual(puzzle.solution);
      }
    }
    // xyWing, swordfish and xyzWing are rare; the rest must show up in a dozen puzzles of each level.
    const rare: Technique[] = ['xyWing', 'swordfish', 'xyzWing'];
    const common = TECHNIQUES.map(([name]) => name).filter((n) => !rare.includes(n));
    for (const name of common) expect(used, name).toContain(name);
    expect(used.has('xyWing') || used.has('swordfish')).toBe(true);
  }, 60_000);
});

describe('generator', () => {
  it.each(DIFFICULTIES)('creates a unique %s puzzle needing exactly its tier', (difficulty) => {
    const puzzle = generate(difficulty, `test-${difficulty}`);
    expect(isValidSolution(puzzle.solution)).toBe(true);
    puzzle.givens.forEach((v, i) => {
      if (v !== 0) expect(v).toBe(puzzle.solution[i]);
    });
    expect(countSolutions(puzzle.givens)).toBe(1);
    expect(grade(puzzle.givens).maxTier).toBe(LEVELS[difficulty].tier);
    expect(puzzle.givens.filter(Boolean).length).toBeGreaterThanOrEqual(
      LEVELS[difficulty].minGivens,
    );
  });

  it('is deterministic for the same seed', () => {
    expect(generate('medium', 'daily:2026-11-29')).toEqual(generate('medium', 'daily:2026-11-29'));
    expect(generate('medium', 'a').givens).not.toEqual(generate('medium', 'b').givens);
  });
});
