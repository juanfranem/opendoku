import { describe, expect, it } from 'vitest';
import type { Digit } from '../../src/domain/board';
import {
  canGoToBookmark,
  createGame,
  enterDigit,
  goToBookmark,
  hintTechnique,
  randomSlot,
  redo,
  replayFrames,
  rewindToCorrect,
  setBookmark,
  slotOf,
  toggleNote,
  undo,
  useHint,
  wrongCells,
  type GameState,
} from '../../src/domain/game';
import { CLASSIC, classicPuzzle } from './fixtures';

const NOW = '2026-11-29T10:00:00.000Z';
const RULES = {
  mistakeLimit: null,
  hintLimit: 3,
  autoRemoveNotes: true,
  validation: 'immediate',
} as const;

const emptyCells = (game: GameState): number[] =>
  game.puzzle.givens.flatMap((v, cell) => (v === 0 ? [cell] : []));
const right = (cell: number) => CLASSIC.solution[cell] as Digit;
const wrong = (cell: number) => ((CLASSIC.solution[cell]! % 9) + 1) as Digit;

function newGame(): GameState {
  return createGame({ id: 'g', puzzle: classicPuzzle(), rules: RULES, now: NOW });
}

describe('saved-game slots', () => {
  it('gives random games one slot per variant and level, and the other kinds one each', () => {
    const game = newGame();
    expect(slotOf(game)).toBe(randomSlot('classic', game.puzzle.difficulty));
    const diagonal = { ...game, puzzle: { ...game.puzzle, variant: 'diagonal' as const } };
    expect(slotOf(diagonal)).toBe(randomSlot('diagonal', game.puzzle.difficulty));
    expect(slotOf({ ...game, source: { kind: 'daily', date: '2026-11-29' } })).toBe('daily');
    expect(slotOf({ ...game, source: { kind: 'dailyPractice', date: '2026-11-20' } })).toBe(
      'practice',
    );
    expect(slotOf({ ...game, source: { kind: 'custom', target: 60_000 } })).toBe('custom');
  });
});

describe('bookmark', () => {
  it('goes back to the bookmark in one action, keeping the moves to redo', () => {
    const [a, b, c] = emptyCells(newGame());
    let game = enterDigit(newGame(), a!, right(a!), NOW);
    game = setBookmark(game);
    expect(game.bookmark).toBe(1);
    expect(canGoToBookmark(game)).toBe(false);

    const marked = game.values;
    game = enterDigit(game, b!, wrong(b!), NOW);
    game = toggleNote(game, c!, 5, NOW);
    expect(canGoToBookmark(game)).toBe(true);

    const back = goToBookmark(game, NOW);
    expect(back.values).toEqual(marked);
    expect(back.undo).toHaveLength(1);
    expect(back.redo).toHaveLength(2);
    // Mistakes are not refunded.
    expect(back.mistakes).toBe(1);
    expect(canGoToBookmark(back)).toBe(false);
  });

  it('redoes forward to a bookmark that lies ahead', () => {
    const [a, b] = emptyCells(newGame());
    let game = enterDigit(newGame(), a!, right(a!), NOW);
    game = setBookmark(enterDigit(game, b!, right(b!), NOW));
    game = undo(undo(game, NOW), NOW);
    expect(game.bookmark).toBe(2);
    const ahead = goToBookmark(game, NOW);
    expect(ahead.undo).toHaveLength(2);
    expect(ahead.values[b!]).toBe(right(b!));
  });

  it('is removed by a new move made after undoing past it', () => {
    const [a, b] = emptyCells(newGame());
    let game = setBookmark(enterDigit(newGame(), a!, right(a!), NOW));
    game = undo(game, NOW);
    // Redo keeps it reachable…
    expect(redo(game, NOW).bookmark).toBe(1);
    // …a new move does not.
    expect(enterDigit(game, b!, right(b!), NOW).bookmark).toBeNull();
    // A new move after the bookmark keeps it.
    const later = enterDigit(setBookmark(newGame()), b!, right(b!), NOW);
    expect(later.bookmark).toBe(0);
  });
});

describe('techniques behind hints', () => {
  it('names the technique a hint stands for', () => {
    const cells = [1, 2];
    expect(hintTechnique({ single: null, after: 'xWing' })).toBe('xWing');
    expect(hintTechnique({ single: { kind: 'hidden', unit: 'row', cells }, after: null })).toBe(
      'hiddenSingle',
    );
    expect(hintTechnique({ single: { kind: 'naked' }, after: null })).toBe('nakedSingle');
    expect(hintTechnique({ single: null, after: null })).toBeNull();
  });

  it('keeps the technique of every hint used, also after undoing it', () => {
    let game = useHint(newGame(), null, NOW).state;
    expect(game.hintTechniques).toHaveLength(1);
    game = undo(game, NOW);
    expect(game.hintTechniques).toHaveLength(1);
  });

  it('gives slot "drill" to technique drills', () => {
    expect(slotOf({ ...newGame(), source: { kind: 'drill', technique: 'xWing' } })).toBe('drill');
  });
});

describe('solve replay', () => {
  it('shows the givens, then the board after each move kept in the history', () => {
    const [a, b] = emptyCells(newGame());
    let game = toggleNote(newGame(), a!, 4, NOW);
    game = enterDigit(game, b!, wrong(b!), NOW);
    game = undo(game, NOW);
    game = useHint(game, a!, NOW).state;
    game = { ...game, colors: game.colors.map(() => 1) };

    const frames = replayFrames(game);
    expect(frames).toHaveLength(3);
    expect(frames[0]!.values).toEqual(game.puzzle.givens);
    expect(frames[1]!.notes[a!]).not.toBe(0);
    // The undone wrong digit is not replayed.
    expect(frames.some((f) => f.values[b!] !== 0)).toBe(false);
    expect(frames[2]!.values).toEqual(game.values);
    expect(frames[2]!.hintCells).toEqual([a]);
    expect(frames[2]!.colors.every((c) => c === 0)).toBe(true);
  });
});

describe('back to the last correct state', () => {
  it('undoes moves until no wrong number is left', () => {
    const [a, b, c] = emptyCells(newGame());
    let game = enterDigit(newGame(), a!, right(a!), NOW);
    game = enterDigit(game, b!, wrong(b!), NOW);
    game = toggleNote(game, c!, 3, NOW);
    const { state, moves } = rewindToCorrect(game, NOW);
    expect(moves).toBe(2);
    expect(wrongCells(state)).toEqual([]);
    expect(state.values[a!]).toBe(right(a!));
    expect(state.redo).toHaveLength(2);
  });

  it('stops at a later correct state when an earlier mistake was already fixed', () => {
    const [a, b] = emptyCells(newGame());
    let game = enterDigit(newGame(), a!, wrong(a!), NOW);
    game = enterDigit(game, a!, right(a!), NOW);
    game = enterDigit(game, b!, wrong(b!), NOW);
    const { state, moves } = rewindToCorrect(game, NOW);
    expect(moves).toBe(1);
    expect(state.values[a!]).toBe(right(a!));
  });

  it('does nothing on a board without wrong numbers', () => {
    const game = newGame();
    expect(rewindToCorrect(game, NOW)).toEqual({ state: game, moves: 0 });
  });
});
