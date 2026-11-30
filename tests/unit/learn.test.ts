import { describe, expect, it } from 'vitest';
import { digitBit, hasDigit } from '../../src/domain/board';
import { generate } from '../../src/domain/generator';
import {
  LEARN_TECHNIQUES,
  eliminationMasks,
  exampleGame,
  exampleSeed,
  findExample,
  stepDigit,
  techniqueLevel,
} from '../../src/domain/learn';
import { TECHNIQUE_TIER } from '../../src/domain/solver/techniques';
import { CLASSIC, classicPuzzle } from './fixtures';

describe('learn techniques', () => {
  it('lists every technique once, from easiest to hardest', () => {
    expect(new Set(LEARN_TECHNIQUES).size).toBe(Object.keys(TECHNIQUE_TIER).length);
    const tiers = LEARN_TECHNIQUES.map((t) => TECHNIQUE_TIER[t]);
    expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
    expect(techniqueLevel('nakedSingle')).toBe('novice');
    expect(techniqueLevel('simpleColoring')).toBe('extreme');
  });

  // Guards EXAMPLE_SEEDS: a generator change that breaks one fails here.
  it.each(LEARN_TECHNIQUES)(
    'has a real example of %s',
    (technique) => {
      const puzzle = generate(techniqueLevel(technique), exampleSeed(technique));
      const example = findExample(puzzle.givens, technique);
      expect(example, `pick a new seed for ${technique}`).not.toBeNull();
      const { step, candidates, values } = example!;
      expect(step.technique).toBe(technique);
      expect(step.pattern.length).toBeGreaterThan(0);
      // Every change the step makes is sound and visible in the notes.
      for (const { cell, digit } of step.eliminations) {
        expect(hasDigit(candidates[cell]!, digit)).toBe(true);
        expect(puzzle.solution[cell]).not.toBe(digit);
      }
      for (const { cell, digit } of step.placements) {
        expect(values[cell]).toBe(0);
        expect(puzzle.solution[cell]).toBe(digit);
      }
      if (technique === 'simpleColoring') expect(step.colors).toHaveLength(2);
    },
    30_000,
  );

  it('builds a read-only board with notes, colours and eliminations', () => {
    const example = findExample(CLASSIC.givens, 'nakedSingle')!;
    const game = exampleGame(example, classicPuzzle());
    expect(game.puzzle.givens).toEqual(example.values);
    expect(game.notes).toEqual(example.candidates);
    expect(game.colors.every((c) => c === 0)).toBe(true);

    const colored = exampleGame(
      { ...example, step: { ...example.step, colors: [[1], [2]] } },
      classicPuzzle(),
    );
    expect([colored.colors[1], colored.colors[2]]).toEqual([1, 2]);
  });

  it('summarises a step: removed candidates and its single digit', () => {
    const step = {
      technique: 'xWing' as const,
      placements: [],
      eliminations: [
        { cell: 3, digit: 4 as const },
        { cell: 3, digit: 5 as const },
      ],
      pattern: [0],
    };
    expect(eliminationMasks(step)[3]).toBe(digitBit(4) | digitBit(5));
    expect(stepDigit(step)).toBeNull();
    expect(stepDigit({ ...step, eliminations: [step.eliminations[0]!] })).toBe(4);
  });
});
