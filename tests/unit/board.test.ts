import { describe, expect, it } from 'vitest';
import {
  BOXES,
  PEERS,
  UNITS,
  bitCount,
  boxOf,
  digitsOf,
  formatGrid,
  parseGrid,
} from '../../src/domain/board';
import { createRng } from '../../src/domain/random';

describe('board geometry', () => {
  it('has 27 units of 9 distinct cells', () => {
    expect(UNITS).toHaveLength(27);
    for (const unit of UNITS) expect(new Set(unit).size).toBe(9);
  });

  it('gives every cell 20 peers, excluding itself', () => {
    PEERS.forEach((peers, cell) => {
      expect(new Set(peers).size).toBe(20);
      expect(peers).not.toContain(cell);
    });
  });

  it('maps cells to the right box', () => {
    expect(boxOf(0)).toBe(0);
    expect(boxOf(40)).toBe(4);
    expect(boxOf(80)).toBe(8);
    BOXES.forEach((box, b) => box.forEach((cell) => expect(boxOf(cell)).toBe(b)));
  });
});

describe('digit masks', () => {
  it('counts and lists digits', () => {
    const mask = (1 << 1) | (1 << 5) | (1 << 9);
    expect(bitCount(mask)).toBe(3);
    expect(digitsOf(mask)).toEqual([1, 5, 9]);
  });
});

describe('grid text format', () => {
  it('round-trips', () => {
    const text =
      '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
    expect(formatGrid(parseGrid(text))).toBe(text);
    expect(parseGrid(text.replace(/\./g, '0'))).toEqual(parseGrid(text));
  });

  it('rejects malformed input', () => {
    expect(() => parseGrid('123')).toThrow();
    expect(() => parseGrid('x'.repeat(81))).toThrow();
  });
});

describe('seeded random', () => {
  it('is deterministic per seed', () => {
    const a = createRng('seed');
    const b = createRng('seed');
    const c = createRng('other');
    const seqA = [a.next(), a.next(), a.next()];
    expect([b.next(), b.next(), b.next()]).toEqual(seqA);
    expect([c.next(), c.next(), c.next()]).not.toEqual(seqA);
  });

  it('produces integers in range and permutations', () => {
    const rng = createRng('range');
    for (let i = 0; i < 1000; i++) {
      const n = rng.int(9);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(9);
    }
    const items = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect([...rng.shuffle(items)].sort()).toEqual(items);
  });
});
