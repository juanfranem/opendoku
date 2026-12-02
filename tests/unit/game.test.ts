import { describe, expect, it } from 'vitest';
import { PEERS, digitBit, type Digit } from '../../src/domain/board';
import {
  DEFAULT_RULES,
  addElapsed,
  autoFillNotes,
  checkNotes,
  clearColors,
  createGame,
  cycleColor,
  digitProgress,
  enterDigit,
  eraseCell,
  eraseCells,
  hasColors,
  hintsRemaining,
  isEditable,
  planHint,
  progressRatio,
  redo,
  restartGame,
  toggleNote,
  toggleNotes,
  undo,
  useHint,
  wrongCells,
  type GameRules,
  type GameState,
} from '../../src/domain/game';
import {
  BOXES,
  COLS,
  DIAGONALS,
  GEOMETRY,
  ROWS,
  WINDOWS,
  boxEndsBelow,
  boxEndsRight,
} from '../../src/domain/board';
import { generate } from '../../src/domain/generator';
import { findHint } from '../../src/domain/hints';
import { countSolutions } from '../../src/domain/solver/bruteforce';
import { CLASSIC, classicPuzzle } from './fixtures';

const NOW = '2026-11-29T10:00:00.000Z';

// Cell 2 (row 1, col 3) is empty; its answer is 4. Cell 0 is a given (5).
const EMPTY = 2;
const ANSWER = CLASSIC.solution[EMPTY] as Digit;
const WRONG: Digit = ANSWER === 1 ? 2 : 1;

function newGame(rules?: Partial<GameRules>): GameState {
  return createGame({
    id: 'g1',
    puzzle: classicPuzzle(),
    rules: { ...DEFAULT_RULES, ...rules },
    now: NOW,
  });
}

/** Fills every empty cell correctly except `except`. */
function fillAllBut(state: GameState, except: number): GameState {
  let s = state;
  s.puzzle.givens.forEach((v, cell) => {
    if (v === 0 && cell !== except) s = enterDigit(s, cell, s.puzzle.solution[cell] as Digit, NOW);
  });
  return s;
}

describe('entering digits', () => {
  it('places a correct digit without a mistake', () => {
    const s = enterDigit(newGame(), EMPTY, ANSWER, NOW);
    expect(s.values[EMPTY]).toBe(ANSWER);
    expect(s.mistakes).toBe(0);
  });

  it('counts a wrong digit as a mistake but keeps it on the board', () => {
    const s = enterDigit(newGame(), EMPTY, WRONG, NOW);
    expect(s.values[EMPTY]).toBe(WRONG);
    expect(s.mistakes).toBe(1);
  });

  it('ignores givens', () => {
    const g = newGame();
    expect(isEditable(g, 0)).toBe(false);
    expect(enterDigit(g, 0, 1, NOW)).toBe(g);
  });

  it('clears the cell when the same digit is entered again', () => {
    const s = enterDigit(enterDigit(newGame(), EMPTY, ANSWER, NOW), EMPTY, ANSWER, NOW);
    expect(s.values[EMPTY]).toBe(0);
  });

  it('removes the digit from peer notes when enabled', () => {
    let s = toggleNote(newGame(), 3, ANSWER, NOW); // same row as EMPTY
    s = enterDigit(s, EMPTY, ANSWER, NOW);
    expect(s.notes[3]! & digitBit(ANSWER)).toBe(0);

    let off = toggleNote(newGame({ autoRemoveNotes: false }), 3, ANSWER, NOW);
    off = enterDigit(off, EMPTY, ANSWER, NOW);
    expect(off.notes[3]! & digitBit(ANSWER)).not.toBe(0);
  });
});

describe('notes and erase', () => {
  it('toggles notes only in empty cells', () => {
    let s = toggleNote(newGame(), EMPTY, 1, NOW);
    s = toggleNote(s, EMPTY, 2, NOW);
    expect(s.notes[EMPTY]).toBe(digitBit(1) | digitBit(2));
    s = toggleNote(s, EMPTY, 1, NOW);
    expect(s.notes[EMPTY]).toBe(digitBit(2));
    const filled = enterDigit(s, EMPTY, ANSWER, NOW);
    expect(toggleNote(filled, EMPTY, 3, NOW)).toBe(filled);
  });

  it('erases values and notes, never givens', () => {
    const withValue = enterDigit(newGame(), EMPTY, ANSWER, NOW);
    expect(eraseCell(withValue, EMPTY, NOW).values[EMPTY]).toBe(0);
    const withNotes = toggleNote(newGame(), EMPTY, 1, NOW);
    expect(eraseCell(withNotes, EMPTY, NOW).notes[EMPTY]).toBe(0);
    const g = newGame();
    expect(eraseCell(g, 0, NOW)).toBe(g);
  });

  it('toggles a note in several cells as one move, adding it unless all have it', () => {
    // EMPTY and 3 are empty, 0 is a given; 3 starts with the note.
    const start = toggleNote(newGame(), 3, 1, NOW);
    const added = toggleNotes(start, [0, EMPTY, 3], 1, NOW);
    expect([added.notes[0], added.notes[EMPTY], added.notes[3]]).toEqual([
      0,
      digitBit(1),
      digitBit(1),
    ]);
    expect(added.undo).toHaveLength(start.undo.length + 1);
    expect(undo(added, NOW).notes).toEqual(start.notes);

    const removed = toggleNotes(added, [EMPTY, 3], 1, NOW);
    expect([removed.notes[EMPTY], removed.notes[3]]).toEqual([0, 0]);
    const g = newGame();
    expect(toggleNotes(g, [0], 1, NOW)).toBe(g);
  });

  it('erases several cells as one move, skipping givens', () => {
    const s = toggleNote(enterDigit(newGame(), EMPTY, ANSWER, NOW), 3, 1, NOW);
    const erased = eraseCells(s, [0, EMPTY, 3], NOW);
    expect([erased.values[EMPTY], erased.notes[3], erased.values[0]]).toEqual([0, 0, s.values[0]]);
    expect(erased.undo).toHaveLength(s.undo.length + 1);
    expect(undo(erased, NOW).values).toEqual(s.values);
  });
});

describe('undo and redo', () => {
  it('restores the board but never refunds mistakes', () => {
    const wrong = enterDigit(newGame(), EMPTY, WRONG, NOW);
    const undone = undo(wrong, NOW);
    expect(undone.values[EMPTY]).toBe(0);
    expect(undone.mistakes).toBe(1);
    const redone = redo(undone, NOW);
    expect(redone.values[EMPTY]).toBe(WRONG);
    expect(redone.mistakes).toBe(1);
  });

  it('restores peer notes removed automatically', () => {
    const before = toggleNote(newGame(), 3, ANSWER, NOW);
    const after = enterDigit(before, EMPTY, ANSWER, NOW);
    expect(undo(after, NOW).notes).toEqual(before.notes);
  });

  it('clears the redo stack on a new move', () => {
    const s = undo(enterDigit(newGame(), EMPTY, ANSWER, NOW), NOW);
    expect(s.redo).toHaveLength(1);
    expect(toggleNote(s, EMPTY, 1, NOW).redo).toHaveLength(0);
  });
});

describe('hints', () => {
  it('fills the selected cell and locks it', () => {
    const { state, cell } = useHint(newGame(), EMPTY, NOW);
    expect(cell).toBe(EMPTY);
    expect(state.values[EMPTY]).toBe(ANSWER);
    expect(state.hintCells).toContain(EMPTY);
    expect(state.hintsUsed).toBe(1);
    expect(isEditable(state, EMPTY)).toBe(false);
  });

  it('picks a logically solvable cell when nothing useful is selected', () => {
    const { state, cell } = useHint(newGame(), 0, NOW); // 0 is a given
    expect(cell).not.toBeNull();
    expect(state.values[cell!]).toBe(CLASSIC.solution[cell!]);
  });

  it('corrects a wrong entry in the selected cell', () => {
    const wrong = enterDigit(newGame(), EMPTY, WRONG, NOW);
    expect(useHint(wrong, EMPTY, NOW).state.values[EMPTY]).toBe(ANSWER);
  });

  it('respects the hint limit and does not refund on undo', () => {
    let s = newGame({ hintLimit: 1 });
    s = useHint(s, EMPTY, NOW).state;
    expect(hintsRemaining(s)).toBe(0);
    expect(useHint(s, 3, NOW).cell).toBeNull();
    const undone = undo(s, NOW);
    expect(undone.values[EMPTY]).toBe(0);
    expect(undone.hintCells).not.toContain(EMPTY);
    expect(undone.hintsUsed).toBe(1);
  });
});

describe('step-by-step hint plan', () => {
  it('points at the area first only for a hidden single chosen by the solver', () => {
    const plan = planHint(newGame(), null)!;
    const hidden = plan.reason.single?.kind === 'hidden';
    expect(plan.steps).toEqual(hidden ? ['area', 'cell', 'digit'] : ['cell', 'digit']);
    expect(plan.digit).toBe(CLASSIC.solution[plan.cell]);
  });

  it('skips the area for a selected cell, and the cell step with no simple reason', () => {
    const plan = planHint(newGame(), EMPTY)!;
    expect(plan.cell).toBe(EMPTY);
    expect(plan.steps).toEqual(plan.reason.single ? ['cell', 'digit'] : ['digit']);
  });

  it('plans nothing when no hint is left', () => {
    expect(planHint(newGame({ hintLimit: 0 }), null)).toBeNull();
  });

  it('places the planned digit with its reason, using one hint', () => {
    const plan = planHint(newGame(), null)!;
    const result = useHint(newGame(), null, NOW, plan);
    expect(result.cell).toBe(plan.cell);
    expect(result.reason).toEqual(plan.reason);
    expect(result.state.values[plan.cell]).toBe(plan.digit);
    expect(result.state.hintsUsed).toBe(1);
  });

  it('ignores a plan for a cell that is no longer editable', () => {
    const g = newGame();
    const plan = planHint(g, EMPTY)!;
    const hinted = useHint(g, EMPTY, NOW).state;
    expect(useHint(hinted, null, NOW, plan).cell).toBeNull();
  });
});

describe('check notes', () => {
  const withNotes = (s: GameState, cell: number, digits: Digit[]) =>
    digits.reduce((acc, d) => toggleNote(acc, cell, d, NOW), s);

  it('finds nothing when the notes hold the answer and no repeated number', () => {
    const { impossible, missing } = checkNotes(withNotes(newGame(), EMPTY, [ANSWER, 1]));
    expect(impossible.every((mask) => mask === 0)).toBe(true);
    expect(missing).toEqual([]);
  });

  it('marks notes that repeat a placed number, even a wrong one', () => {
    // 5 is a given in the same row; 1 is a wrong digit placed in the same row.
    let s = enterDigit(newGame(), 3, 1, NOW);
    s = withNotes(s, EMPTY, [ANSWER, 5, 1]);
    expect(checkNotes(s).impossible[EMPTY]).toBe(digitBit(5) | digitBit(1));
  });

  it('lists cells whose notes leave out the right number', () => {
    const s = withNotes(newGame(), EMPTY, [1, 2]);
    expect(checkNotes(s).missing).toEqual([EMPTY]);
  });

  it('ignores filled cells and cells without notes', () => {
    const s = enterDigit(withNotes(newGame(), EMPTY, [1]), EMPTY, ANSWER, NOW);
    const result = checkNotes(s);
    expect(result.missing).toEqual([]);
    expect(result.impossible[EMPTY]).toBe(0);
  });
});

describe('corner notes', () => {
  const peer = PEERS[EMPTY]!.find((c) => CLASSIC.givens[c] === 0)!;

  it('keeps corner notes apart from grid or centre notes, one undoable move each', () => {
    let s = toggleNote(newGame(), EMPTY, 1, NOW, 'corners');
    s = toggleNote(s, EMPTY, 2, NOW);
    expect(s.corners[EMPTY]).toBe(digitBit(1));
    expect(s.notes[EMPTY]).toBe(digitBit(2));
    s = undo(s, NOW);
    expect(s.notes[EMPTY]).toBe(0);
    s = undo(s, NOW);
    expect(s.corners[EMPTY]).toBe(0);
    expect(redo(s, NOW).corners[EMPTY]).toBe(digitBit(1));
  });

  it('toggles a corner note in several cells together', () => {
    const s = toggleNotes(newGame(), [EMPTY, peer], 3, NOW, 'corners');
    expect([s.corners[EMPTY], s.corners[peer]]).toEqual([digitBit(3), digitBit(3)]);
    expect(s.notes.every((n) => n === 0)).toBe(true);
  });

  it('clears them with the cell value and removes the digit from peers', () => {
    let s = toggleNote(newGame(), EMPTY, 1, NOW, 'corners');
    s = toggleNote(s, peer, ANSWER, NOW, 'corners');
    s = enterDigit(s, EMPTY, ANSWER, NOW);
    expect(s.corners[EMPTY]).toBe(0);
    expect(s.corners[peer]).toBe(0);
    s = undo(s, NOW);
    expect(s.corners[EMPTY]).toBe(digitBit(1));
    expect(s.corners[peer]).toBe(digitBit(ANSWER));
  });

  it('erases them', () => {
    const s = eraseCell(toggleNote(newGame(), EMPTY, 1, NOW, 'corners'), EMPTY, NOW);
    expect(s.corners[EMPTY]).toBe(0);
    expect(s.undo.at(-1)?.kind).toBe('erase');
  });

  it('checks corner notes for repeated numbers but never for a missing one', () => {
    // 5 is a given in the same row.
    const s = toggleNote(toggleNote(newGame(), EMPTY, 5, NOW, 'corners'), EMPTY, 1, NOW, 'corners');
    const result = checkNotes(s);
    expect(result.impossibleCorners[EMPTY]).toBe(digitBit(5));
    expect(result.impossible[EMPTY]).toBe(0);
    expect(result.missing).toEqual([]);
  });

  it('undoes moves saved before corner notes existed', () => {
    const s = toggleNote(newGame(), EMPTY, 1, NOW);
    const strip = ({ cell, value, notes }: { cell: number; value: number; notes: number }) => ({
      cell,
      value,
      notes,
    });
    const old = s.undo.map((m) => ({
      ...m,
      before: m.before.map(strip),
      after: m.after.map(strip),
    }));
    const undone = undo({ ...s, undo: old }, NOW);
    expect(undone.notes[EMPTY]).toBe(0);
    expect(undone.corners[EMPTY]).toBe(0);
  });
});

describe('colour marks', () => {
  it('cycles none, A, B and back to none on any cell', () => {
    let s = newGame();
    s = cycleColor(s, 0); // a given
    expect(s.colors[0]).toBe(1);
    s = cycleColor(s, 0);
    expect(s.colors[0]).toBe(2);
    s = cycleColor(s, 0);
    expect(s.colors[0]).toBe(0);
  });

  it('is not a move: no history, kept through undo', () => {
    let s = enterDigit(newGame(), EMPTY, ANSWER, NOW);
    s = cycleColor(s, EMPTY);
    expect(s.undo).toHaveLength(1);
    expect(undo(s, NOW).colors[EMPTY]).toBe(1);
  });

  it('clears every mark', () => {
    const s = cycleColor(cycleColor(newGame(), EMPTY), 3);
    expect(hasColors(s)).toBe(true);
    expect(hasColors(clearColors(s))).toBe(false);
  });
});

describe('diagonal variant', () => {
  const diagonal = generate('medium', 'test:diagonal', 'diagonal');
  const game = () => createGame({ id: 'd', puzzle: diagonal, now: NOW });

  it('generates a unique puzzle whose diagonals hold 1–9 once', () => {
    expect(diagonal.variant).toBe('diagonal');
    for (const line of DIAGONALS) {
      expect(new Set(line.map((c) => diagonal.solution[c])).size).toBe(9);
    }
    expect(countSolutions(diagonal.givens, 2, 'diagonal')).toBe(1);
  });

  it('removes a placed digit from the notes along its diagonal', () => {
    // Cells 0 and 80 share only the main diagonal.
    const empty = [0, 80].every((c) => diagonal.givens[c] === 0);
    if (!empty) return;
    const digit = diagonal.solution[0] as Digit;
    let s = toggleNote(game(), 80, digit, NOW);
    s = enterDigit(s, 0, digit, NOW);
    expect(s.notes[80]! & digitBit(digit)).toBe(0);
  });

  it('can explain a hint by its diagonal', () => {
    const values = [...diagonal.solution];
    // Leave one empty cell on the anti-diagonal; it is the last place there.
    values[8] = 0;
    const hint = findHint(values, diagonal.solution, 8, GEOMETRY.diagonal)!;
    expect(hint.reason.single?.kind).toBe('hidden');
    const units = [BOXES[2], ROWS[0], COLS[8], DIAGONALS[1]];
    expect(units).toContainEqual((hint.reason.single as { cells: readonly number[] }).cells);
  });

  it('keeps classic puzzles free of a variant', () => {
    expect(classicPuzzle().variant).toBeUndefined();
    expect(generate('novice', 'test:classic').variant).toBeUndefined();
  });
});

describe('windoku variant', () => {
  const windoku = generate('easy', 'test:windoku', 'windoku');

  it('generates a unique puzzle whose four windows hold 1–9 once', () => {
    expect(windoku.variant).toBe('windoku');
    expect(WINDOWS).toHaveLength(4);
    for (const window of WINDOWS) {
      expect(new Set(window.map((c) => windoku.solution[c])).size).toBe(9);
    }
    expect(countSolutions(windoku.givens, 2, 'windoku')).toBe(1);
  });

  it('makes cells of one window see each other', () => {
    // Cells 10 (row 2, column 2) and 30 (row 4, column 4) share only the first window.
    expect(WINDOWS[0]).toEqual([10, 11, 12, 19, 20, 21, 28, 29, 30]);
    expect(GEOMETRY.classic.peers[10]).not.toContain(30);
    expect(GEOMETRY.windoku.peers[10]).toContain(30);
    expect(GEOMETRY.windoku.units).toHaveLength(31);
  });
});

describe('jigsaw variant', () => {
  const jigsaw = generate('easy', 'test:jigsaw', 'jigsaw');
  const { boxes, boxOf } = GEOMETRY.jigsaw;

  it('has nine connected boxes of nine cells', () => {
    expect(new Set(boxes.flat()).size).toBe(81);
    for (const box of boxes) {
      expect(box).toHaveLength(9);
      // Flood fill from the first cell through side neighbours of the same box.
      const reached = new Set([box[0]!]);
      for (const cell of reached)
        for (const next of [
          cell - 9,
          cell + 9,
          cell % 9 ? cell - 1 : -1,
          (cell + 1) % 9 ? cell + 1 : -1,
        ])
          if (box.includes(next)) reached.add(next);
      expect(reached.size).toBe(9);
    }
    // At least one box is not a 3 × 3 square.
    expect(boxes.some((box, b) => box.join() !== BOXES[b]!.join())).toBe(true);
  });

  it('generates a unique puzzle whose irregular boxes hold 1–9 once', () => {
    expect(jigsaw.variant).toBe('jigsaw');
    for (const box of boxes) expect(new Set(box.map((c) => jigsaw.solution[c])).size).toBe(9);
    expect(countSolutions(jigsaw.givens, 2, 'jigsaw')).toBe(1);
  });

  it('generates Medium and Hard puzzles quickly', () => {
    // These seeds took 7–64 s each before jigsaw fills restarted when stuck; now
    // about 0.1 s each. The bound leaves ample room for slow CI machines.
    const start = performance.now();
    for (const difficulty of ['medium', 'hard'] as const) {
      for (const seed of ['probe:0', 'probe:4', 'probe:5']) {
        const puzzle = generate(difficulty, seed, 'jigsaw');
        expect(countSolutions(puzzle.givens, 2, 'jigsaw')).toBe(1);
      }
    }
    expect(performance.now() - start).toBeLessThan(8_000);
  });

  it('draws thick lines where neighbouring cells lie in different boxes', () => {
    // Classic: after columns and rows 3 and 6, never at the outer edge.
    expect(boxEndsRight(GEOMETRY.classic, 2)).toBe(true);
    expect(boxEndsRight(GEOMETRY.classic, 1)).toBe(false);
    expect(boxEndsRight(GEOMETRY.classic, 8)).toBe(false);
    expect(boxEndsBelow(GEOMETRY.classic, 18)).toBe(true);
    expect(boxEndsBelow(GEOMETRY.classic, 72)).toBe(false);
    // Jigsaw: cell 2 (box 0) and 3 (box 1); cell 18 (box 3) above 27 (box 3).
    expect(boxOf(2)).not.toBe(boxOf(3));
    expect(boxEndsRight(GEOMETRY.jigsaw, 2)).toBe(true);
    expect(boxEndsBelow(GEOMETRY.jigsaw, 18)).toBe(false);
  });
});

describe('end of game', () => {
  it('is won when the last correct digit is placed', () => {
    const s = enterDigit(fillAllBut(newGame(), EMPTY), EMPTY, ANSWER, NOW);
    expect(s.status).toBe('won');
    expect(digitProgress(s)[ANSWER]).toBe(9);
    expect(enterDigit(s, EMPTY, WRONG, NOW)).toBe(s);
  });

  it('is won when the last cell is revealed by a hint', () => {
    expect(useHint(fillAllBut(newGame(), EMPTY), null, NOW).state.status).toBe('won');
  });

  it('is lost when the mistake limit is reached', () => {
    let s = newGame({ mistakeLimit: 2 });
    s = enterDigit(s, EMPTY, WRONG, NOW);
    expect(s.status).toBe('playing');
    s = enterDigit(s, 3, ((CLASSIC.solution[3]! % 9) + 1) as Digit, NOW);
    expect(s.status).toBe('lost');
  });

  it('never ends by mistakes when unlimited', () => {
    let s = newGame({ mistakeLimit: null });
    for (let i = 0; i < 10; i++) s = enterDigit(eraseCell(s, EMPTY, NOW), EMPTY, WRONG, NOW);
    expect(s.mistakes).toBe(10);
    expect(s.status).toBe('playing');
  });
});

describe('time and restart', () => {
  it('accumulates time only while playing', () => {
    const s = addElapsed(addElapsed(newGame(), 1000), 500);
    expect(s.elapsedMs).toBe(1500);
    const lost = { ...s, status: 'lost' as const };
    expect(addElapsed(lost, 1000)).toBe(lost);
  });

  it('restarts the same puzzle from scratch', () => {
    const played = enterDigit(newGame(), EMPTY, WRONG, NOW);
    const fresh = restartGame(played, 'g2', NOW);
    expect(fresh.puzzle).toEqual(played.puzzle);
    expect(fresh.mistakes).toBe(0);
    expect(fresh.values).toEqual(CLASSIC.givens);
  });
});

describe('on-completion validation', () => {
  const rules = { validation: 'onCompletion' as const, mistakeLimit: 1 };

  it('neither counts wrong digits nor ends the game', () => {
    const s = enterDigit(newGame(rules), EMPTY, WRONG, NOW);
    expect(s.mistakes).toBe(0);
    expect(s.status).toBe('playing');
    expect(wrongCells(s)).toEqual([EMPTY]);
  });

  it('counts every placement in the digit progress so the pad reveals nothing', () => {
    const s = enterDigit(newGame(rules), EMPTY, WRONG, NOW);
    expect(digitProgress(s)[WRONG]).toBe(digitProgress(newGame(rules))[WRONG] + 1);
  });

  it('wins once the board is correct', () => {
    const s = fillAllBut(enterDigit(newGame(rules), EMPTY, WRONG, NOW), EMPTY);
    expect(s.status).toBe('playing');
    expect(enterDigit(s, EMPTY, ANSWER, NOW).status).toBe('won');
  });
});

describe('auto-fill notes', () => {
  it('fills empty cells with the digits not used by their peers, as one undoable move', () => {
    const g = newGame();
    const s = autoFillNotes(g, NOW);
    expect(s.notes[EMPTY]! & digitBit(ANSWER)).toBeTruthy();
    expect(s.notes[0]).toBe(0); // given
    for (const peer of PEERS[EMPTY]!) expect(s.notes[EMPTY]! & digitBit(s.values[peer]!)).toBe(0);
    expect(undo(s, NOW).notes).toEqual(g.notes);
  });

  it('does nothing when notes are already complete', () => {
    const s = autoFillNotes(newGame(), NOW);
    expect(autoFillNotes(s, NOW)).toBe(s);
  });
});

describe('progress', () => {
  it('goes from 0 to 1 as the empty cells are solved', () => {
    const g = newGame();
    expect(progressRatio(g)).toBe(0);
    expect(progressRatio(fillAllBut(g, -1))).toBe(1);
  });

  it('ignores wrong digits with immediate validation but counts them on completion', () => {
    expect(progressRatio(enterDigit(newGame(), EMPTY, WRONG, NOW))).toBe(0);
    const s = enterDigit(newGame({ validation: 'onCompletion' }), EMPTY, WRONG, NOW);
    expect(progressRatio(s)).toBeGreaterThan(0);
  });
});
