import { describe, expect, it } from 'vitest';
import { digitBit, type Digit } from '../../src/domain/board';
import {
  addElapsed,
  createGame,
  digitProgress,
  enterDigit,
  eraseCell,
  hintsRemaining,
  isEditable,
  redo,
  restartGame,
  toggleNote,
  undo,
  useHint,
  type GameRules,
  type GameState,
} from '../../src/domain/game';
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
    rules: { mistakeLimit: 3, hintLimit: 3, autoRemoveNotes: true, ...rules },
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
