/**
 * Human solving techniques, used to grade puzzles and to pick hints.
 * Each finder returns the first step that makes progress, or null.
 */
import { bitCount, digitBit, digitsOf, hasDigit, type Digit } from '../board';
import type { CandidateGrid } from './candidates';

export type Technique =
  | 'nakedSingle'
  | 'hiddenSingle'
  | 'lockedCandidates'
  | 'nakedPair'
  | 'hiddenPair'
  | 'nakedTriple'
  | 'hiddenTriple'
  | 'xWing'
  | 'swordfish'
  | 'xyWing'
  | 'xyzWing'
  | 'simpleColoring';

export interface CellDigit {
  cell: number;
  digit: Digit;
}

export interface Step {
  technique: Technique;
  placements: CellDigit[];
  eliminations: CellDigit[];
  /** Cells that make the deduction (shown when teaching the technique). */
  pattern: number[];
  /** Simple colouring only: the chain's two colour groups. */
  colors?: [number[], number[]];
}

type Finder = (g: CandidateGrid) => Step | null;

/** Difficulty tier of each technique (1 = easiest). */
export const TECHNIQUE_TIER: Readonly<Record<Technique, number>> = {
  nakedSingle: 1,
  hiddenSingle: 2,
  lockedCandidates: 3,
  nakedPair: 3,
  hiddenPair: 4,
  nakedTriple: 4,
  hiddenTriple: 4,
  xWing: 4,
  swordfish: 5,
  xyWing: 5,
  xyzWing: 6,
  simpleColoring: 6,
};

export const isTechnique = (value: unknown): value is Technique =>
  typeof value === 'string' && Object.hasOwn(TECHNIQUE_TIER, value);

function* combinations<T>(items: readonly T[], k: number, start = 0): Generator<T[]> {
  if (k === 0) {
    yield [];
    return;
  }
  for (let i = start; i <= items.length - k; i++) {
    for (const rest of combinations(items, k - 1, i + 1)) yield [items[i]!, ...rest];
  }
}

const isEmpty = (g: CandidateGrid, cell: number): boolean => g.values[cell] === 0;

function cellsWith(g: CandidateGrid, unit: readonly number[], d: number): number[] {
  return unit.filter((cell) => isEmpty(g, cell) && hasDigit(g.cands[cell]!, d));
}

function step(
  technique: Technique,
  placements: CellDigit[],
  eliminations: CellDigit[],
  pattern: number[],
): Step | null {
  return placements.length > 0 || eliminations.length > 0
    ? { technique, placements, eliminations, pattern }
    : null;
}

const nakedSingle: Finder = (g) => {
  for (let cell = 0; cell < g.values.length; cell++) {
    const mask = g.cands[cell]!;
    if (isEmpty(g, cell) && bitCount(mask) === 1) {
      return step('nakedSingle', [{ cell, digit: digitsOf(mask)[0]! }], [], [cell]);
    }
  }
  return null;
};

const hiddenSingle: Finder = (g) => {
  for (const unit of g.geometry.units) {
    for (const digit of g.geometry.digits) {
      const cells = cellsWith(g, unit, digit);
      if (cells.length === 1)
        return step('hiddenSingle', [{ cell: cells[0]!, digit }], [], [...unit]);
    }
  }
  return null;
};

/** Pointing (box → line) and claiming (line → box). */
const lockedCandidates: Finder = (g) => {
  const eliminate = (from: readonly number[], keep: readonly number[], digit: Digit) =>
    cellsWith(g, from, digit)
      .filter((cell) => !keep.includes(cell))
      .map((cell) => ({ cell, digit }));

  const { rows, cols, boxes, rowOf, colOf, boxOf } = g.geometry;
  for (const box of boxes) {
    for (const digit of g.geometry.digits) {
      const cells = cellsWith(g, box, digit);
      if (cells.length < 2) continue;
      const row = rowOf(cells[0]!);
      const col = colOf(cells[0]!);
      const line = cells.every((c) => rowOf(c) === row)
        ? rows[row]
        : cells.every((c) => colOf(c) === col)
          ? cols[col]
          : null;
      const found = line && step('lockedCandidates', [], eliminate(line, box, digit), cells);
      if (found) return found;
    }
  }
  for (const line of [...rows, ...cols]) {
    for (const digit of g.geometry.digits) {
      const cells = cellsWith(g, line, digit);
      if (cells.length < 2) continue;
      const box = boxOf(cells[0]!);
      if (!cells.every((c) => boxOf(c) === box)) continue;
      const found = step('lockedCandidates', [], eliminate(boxes[box]!, line, digit), cells);
      if (found) return found;
    }
  }
  return null;
};

function nakedSubset(size: number, technique: Technique): Finder {
  return (g) => {
    for (const unit of g.geometry.units) {
      const pool = unit.filter((cell) => {
        const n = bitCount(g.cands[cell]!);
        return isEmpty(g, cell) && n >= 2 && n <= size;
      });
      for (const subset of combinations(pool, size)) {
        const union = subset.reduce((mask, cell) => mask | g.cands[cell]!, 0);
        if (bitCount(union) !== size) continue;
        const eliminations = unit
          .filter((cell) => isEmpty(g, cell) && !subset.includes(cell))
          .flatMap((cell) => digitsOf(g.cands[cell]! & union).map((digit) => ({ cell, digit })));
        const found = step(technique, [], eliminations, subset);
        if (found) return found;
      }
    }
    return null;
  };
}

function hiddenSubset(size: number, technique: Technique): Finder {
  return (g) => {
    for (const unit of g.geometry.units) {
      const pool = g.geometry.digits.filter((d) => {
        const n = cellsWith(g, unit, d).length;
        return n >= 2 && n <= size;
      });
      for (const digits of combinations(pool, size)) {
        const cells = [...new Set(digits.flatMap((d) => cellsWith(g, unit, d)))];
        if (cells.length !== size) continue;
        const keep = digits.reduce((mask, d) => mask | digitBit(d), 0);
        const eliminations = cells.flatMap((cell) =>
          digitsOf(g.cands[cell]! & ~keep).map((digit) => ({ cell, digit })),
        );
        const found = step(technique, [], eliminations, cells);
        if (found) return found;
      }
    }
    return null;
  };
}

/** X-Wing (size 2) and Swordfish (size 3), in both orientations. */
function fish(size: number, technique: Technique): Finder {
  return (g) => {
    const { rows, cols, rowOf, colOf } = g.geometry;
    const orientations = [
      { base: rows, cover: cols, coverIndex: colOf },
      { base: cols, cover: rows, coverIndex: rowOf },
    ];
    for (const digit of g.geometry.digits) {
      for (const { base, cover, coverIndex } of orientations) {
        const lines = base
          .map((line) => cellsWith(g, line, digit))
          .filter((cells) => cells.length >= 2 && cells.length <= size);
        for (const chosen of combinations(lines, size)) {
          const chosenCells = chosen.flat();
          const coverLines = [...new Set(chosenCells.map(coverIndex))];
          if (coverLines.length !== size) continue;
          const eliminations = coverLines
            .flatMap((i) => cellsWith(g, cover[i]!, digit))
            .filter((cell) => !chosenCells.includes(cell))
            .map((cell) => ({ cell, digit }));
          const found = step(technique, [], eliminations, chosenCells);
          if (found) return found;
        }
      }
    }
    return null;
  };
}

const xyWing: Finder = (g) => {
  const bivalue = (cell: number) => isEmpty(g, cell) && bitCount(g.cands[cell]!) === 2;
  for (let pivot = 0; pivot < g.values.length; pivot++) {
    if (!bivalue(pivot)) continue;
    const pivotMask = g.cands[pivot]!;
    const wings = g.geometry.peers[pivot]!.filter(
      (cell) => bivalue(cell) && bitCount(g.cands[cell]! & pivotMask) === 1,
    );
    for (const [a, b] of combinations(wings, 2) as Iterable<[number, number]>) {
      const maskA = g.cands[a]!;
      const maskB = g.cands[b]!;
      const zA = maskA & ~pivotMask;
      const zB = maskB & ~pivotMask;
      // Wings must use different pivot digits and share the same third digit z.
      if (zA !== zB || (maskA & pivotMask) === (maskB & pivotMask)) continue;
      const z = digitsOf(zA)[0]!;
      const eliminations = g.geometry.peers[a]!.filter(
        (cell) =>
          cell !== pivot &&
          cell !== b &&
          g.geometry.peers[b]!.includes(cell) &&
          isEmpty(g, cell) &&
          hasDigit(g.cands[cell]!, z),
      ).map((cell) => ({ cell, digit: z }));
      const found = step('xyWing', [], eliminations, [pivot, a, b]);
      if (found) return found;
    }
  }
  return null;
};

/**
 * XYZ-Wing: a pivot with candidates {x,y,z} sees two bivalue wings {x,z} and
 * {y,z}. Whichever digit the pivot takes, one of the three cells is z, so z
 * goes from every cell that sees all three.
 */
const xyzWing: Finder = (g) => {
  for (let pivot = 0; pivot < g.values.length; pivot++) {
    const pivotMask = g.cands[pivot]!;
    if (!isEmpty(g, pivot) || bitCount(pivotMask) !== 3) continue;
    const wings = g.geometry.peers[pivot]!.filter((cell) => {
      const mask = g.cands[cell]!;
      return isEmpty(g, cell) && bitCount(mask) === 2 && (mask & ~pivotMask) === 0;
    });
    for (const [a, b] of combinations(wings, 2) as Iterable<[number, number]>) {
      const shared = g.cands[a]! & g.cands[b]!;
      if (g.cands[a] === g.cands[b] || bitCount(shared) !== 1) continue;
      const z = digitsOf(shared)[0]!;
      const eliminations = g.geometry.peers[pivot]!.filter(
        (cell) =>
          cell !== a &&
          cell !== b &&
          g.geometry.peers[a]!.includes(cell) &&
          g.geometry.peers[b]!.includes(cell) &&
          isEmpty(g, cell) &&
          hasDigit(g.cands[cell]!, z),
      ).map((cell) => ({ cell, digit: z }));
      const found = step('xyzWing', [], eliminations, [pivot, a, b]);
      if (found) return found;
    }
  }
  return null;
};

/**
 * Simple colouring: for one digit, cells linked by "only two places in a unit"
 * alternate between true and false. Two cells of the same colour in one unit
 * make that colour false (wrap); a cell seeing both colours cannot hold the
 * digit (trap).
 */
const simpleColoring: Finder = (g) => {
  for (const digit of g.geometry.digits) {
    const links = new Map<number, number[]>();
    for (const unit of g.geometry.units) {
      const cells = cellsWith(g, unit, digit);
      if (cells.length !== 2) continue;
      const [a, b] = cells as [number, number];
      links.set(a, [...(links.get(a) ?? []), b]);
      links.set(b, [...(links.get(b) ?? []), a]);
    }
    const colour = new Map<number, 0 | 1>();
    for (const start of links.keys()) {
      if (colour.has(start)) continue;
      // Colour one chain with a breadth-first walk.
      const chain: number[] = [start];
      colour.set(start, 0);
      for (let i = 0; i < chain.length; i++) {
        const cell = chain[i]!;
        for (const next of links.get(cell)!) {
          if (colour.has(next)) continue;
          colour.set(next, colour.get(cell) === 0 ? 1 : 0);
          chain.push(next);
        }
      }
      const groups = [0, 1].map((c) => chain.filter((cell) => colour.get(cell) === c));

      for (const group of groups) {
        const clash = group.some((a) =>
          group.some((b) => a !== b && g.geometry.peers[a]!.includes(b)),
        );
        const found =
          clash &&
          step(
            'simpleColoring',
            [],
            group.map((cell) => ({ cell, digit })),
            chain,
          );
        if (found) return { ...found, colors: [groups[0]!, groups[1]!] };
      }
      const eliminations = [];
      for (let cell = 0; cell < g.values.length; cell++) {
        if (!isEmpty(g, cell) || !hasDigit(g.cands[cell]!, digit) || colour.has(cell)) continue;
        const sees = (group: number[]) => group.some((c) => g.geometry.peers[cell]!.includes(c));
        if (sees(groups[0]!) && sees(groups[1]!)) eliminations.push({ cell, digit });
      }
      const found = step('simpleColoring', [], eliminations, chain);
      if (found) return { ...found, colors: [groups[0]!, groups[1]!] };
    }
  }
  return null;
};

/** Ordered from easiest to hardest; the solver always applies the first that makes progress. */
export const TECHNIQUES: readonly [Technique, Finder][] = [
  ['nakedSingle', nakedSingle],
  ['hiddenSingle', hiddenSingle],
  ['lockedCandidates', lockedCandidates],
  ['nakedPair', nakedSubset(2, 'nakedPair')],
  ['hiddenPair', hiddenSubset(2, 'hiddenPair')],
  ['nakedTriple', nakedSubset(3, 'nakedTriple')],
  ['hiddenTriple', hiddenSubset(3, 'hiddenTriple')],
  ['xWing', fish(2, 'xWing')],
  ['swordfish', fish(3, 'swordfish')],
  ['xyWing', xyWing],
  ['xyzWing', xyzWing],
  ['simpleColoring', simpleColoring],
];
