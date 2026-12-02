/**
 * Game state transitions. Every action is a pure function returning a new state
 * (or the same object when the action does not apply), which keeps undo/redo,
 * persistence and tests simple.
 */
import { DIGITS, digitBit, geometryOf, isDigit, type Digit, type Variant } from './board';
import type { Difficulty } from './difficulty';
import type { Puzzle } from './generator';
import { findHint, type Hint, type HintReason } from './hints';
import type { Technique } from './solver/techniques';

export type GameStatus = 'playing' | 'won' | 'lost';

/**
 * immediate: wrong digits are shown and counted at once.
 * onCompletion: no feedback while playing; mistakes are neither shown nor counted,
 * so the mistake limit never applies. The player checks the board on demand.
 */
export const VALIDATION_MODES = ['immediate', 'onCompletion'] as const;
export type ValidationMode = (typeof VALIDATION_MODES)[number];

export interface GameRules {
  /** Number of mistakes that ends the game; null = unlimited (1 = no mistakes allowed). */
  mistakeLimit: number | null;
  /** Hints available per game; null = unlimited. */
  hintLimit: number | null;
  /** Remove a placed digit from the notes of its row, column and box. */
  autoRemoveNotes: boolean;
  validation: ValidationMode;
}

/**
 * dailyPractice: a past daily challenge replayed for practice; it never counts for streaks.
 * weekly: the weekly challenge of the week starting on `week` (a Monday).
 * drill: a puzzle that needs one technique, started from Learn techniques.
 * custom: a puzzle entered by the player or opened from a share link; `target`
 * is the time to beat (ms) from a "Beat my time" link.
 */
export type GameSource =
  | { kind: 'random' }
  | { kind: 'custom'; target?: number }
  | { kind: 'daily'; date: string }
  | { kind: 'dailyPractice'; date: string }
  | { kind: 'weekly'; week: string }
  | { kind: 'drill'; technique: Technique };

interface CellSnapshot {
  cell: number;
  value: number;
  notes: number;
  /** Corner notes; absent in moves saved before they existed (none). */
  corners?: number;
}

/** One undoable change: the state of every touched cell before and after. */
export interface Move {
  kind: 'value' | 'erase' | 'note' | 'hint';
  before: CellSnapshot[];
  after: CellSnapshot[];
}

export interface GameState {
  id: string;
  puzzle: Puzzle;
  rules: GameRules;
  source: GameSource;
  values: number[];
  /** Candidate bitmask per cell (bit d = digit d): grid notes, or centre notes (D-026). */
  notes: number[];
  /** Corner notes bitmask per cell, used with the "corner and centre" note style (D-026). */
  corners: number[];
  hintCells: number[];
  /** The technique behind each hint used, when it had one ("Where I get stuck" in statistics). */
  hintTechniques: Technique[];
  /** Colour mark per cell (0 none, 1 A, 2 B). Annotations only: not in the undo history. */
  colors: number[];
  mistakes: number;
  hintsUsed: number;
  elapsedMs: number;
  status: GameStatus;
  undo: Move[];
  redo: Move[];
  /** Moves in the history (undo length) when the bookmark was set; null when none. */
  bookmark: number | null;
  startedAt: string;
  updatedAt: string;
}

export const DEFAULT_RULES: GameRules = {
  mistakeLimit: 3,
  hintLimit: 3,
  autoRemoveNotes: true,
  validation: 'immediate',
};

export interface NewGameOptions {
  id: string;
  puzzle: Puzzle;
  rules?: GameRules;
  source?: GameSource;
  now: string;
}

export function createGame({
  id,
  puzzle,
  rules = DEFAULT_RULES,
  source = { kind: 'random' },
  now,
}: NewGameOptions): GameState {
  return {
    id,
    puzzle,
    rules,
    source,
    values: [...puzzle.givens],
    notes: new Array<number>(puzzle.givens.length).fill(0),
    corners: new Array<number>(puzzle.givens.length).fill(0),
    hintCells: [],
    hintTechniques: [],
    colors: new Array<number>(puzzle.givens.length).fill(0),
    mistakes: 0,
    hintsUsed: 0,
    elapsedMs: 0,
    status: 'playing',
    undo: [],
    redo: [],
    bookmark: null,
    startedAt: now,
    updatedAt: now,
  };
}

/**
 * Unfinished games are saved one per slot (D-021): each level of each variant for
 * random games, the daily challenge, a daily practice replay, the weekly challenge, a technique drill and
 * an entered puzzle.
 */
export const randomSlot = (variant: Variant, difficulty: Difficulty): string =>
  `random:${variant}:${difficulty}`;

export function slotOf(game: Pick<GameState, 'source' | 'puzzle'>): string {
  switch (game.source.kind) {
    case 'random':
      return randomSlot(game.puzzle.variant ?? 'classic', game.puzzle.difficulty);
    case 'daily':
      return 'daily';
    case 'dailyPractice':
      return 'practice';
    case 'weekly':
      return 'weekly';
    case 'custom':
      return 'custom';
    case 'drill':
      return 'drill';
  }
}

/** Same puzzle and rules, fresh progress. */
export function restartGame(state: GameState, id: string, now: string): GameState {
  return createGame({ id, puzzle: state.puzzle, rules: state.rules, source: state.source, now });
}

export const isGiven = (state: GameState, cell: number): boolean => state.puzzle.givens[cell] !== 0;

/** Whether a digit exists on the puzzle's board (1–9, or 1–6 on a 6 × 6 board). */
const fitsBoard = (state: GameState, digit: number): boolean =>
  digit <= geometryOf(state.puzzle).size;

export const isEditable = (state: GameState, cell: number): boolean =>
  state.status === 'playing' &&
  cell >= 0 &&
  cell < state.values.length &&
  !isGiven(state, cell) &&
  !state.hintCells.includes(cell);

export const isMistake = (state: GameState, cell: number): boolean =>
  state.values[cell] !== 0 && state.values[cell] !== state.puzzle.solution[cell];

export const hintsRemaining = (state: GameState): number | null =>
  state.rules.hintLimit === null ? null : Math.max(0, state.rules.hintLimit - state.hintsUsed);

/**
 * How many placements each digit has (index 1..9; 7..9 stay 0 on a 6 × 6 board).
 * A digit is complete when it fills the board's size (9, or 6).
 * Immediate validation counts only correct placements; on-completion counts every
 * placement so the number pad does not reveal mistakes.
 */
export function digitProgress(state: GameState): Record<Digit, number> {
  const counts = Object.fromEntries(DIGITS.map((d) => [d, 0])) as Record<Digit, number>;
  const onlyCorrect = state.rules.validation === 'immediate';
  state.values.forEach((v, cell) => {
    if (isDigit(v) && (!onlyCorrect || v === state.puzzle.solution[cell])) counts[v]++;
  });
  return counts;
}

/**
 * Share of the cells to solve (0..1) that are filled, counted like digitProgress:
 * only correct cells with immediate validation, every filled cell on completion.
 */
export function progressRatio(state: GameState): number {
  const givens = state.puzzle.givens.filter((v) => v !== 0).length;
  const placed = Object.values(digitProgress(state)).reduce((a, b) => a + b, 0);
  return (placed - givens) / (state.values.length - givens);
}

export const isBoardFull = (state: GameState): boolean => state.values.every((v) => v !== 0);

/** Cells whose value differs from the solution. */
export const wrongCells = (state: GameState): number[] =>
  state.values.flatMap((_, cell) => (isMistake(state, cell) ? [cell] : []));

/** Colour marks: 0 none, then A and B. */
export const COLOR_MARKS = 2;

/** Cycles a cell's colour mark: none → A → B → none. */
export function cycleColor(state: GameState, cell: number): GameState {
  if (state.status !== 'playing' || cell < 0 || cell >= state.colors.length) return state;
  const colors = [...state.colors];
  colors[cell] = (colors[cell]! + 1) % (COLOR_MARKS + 1);
  return { ...state, colors };
}

export const hasColors = (state: GameState): boolean => state.colors.some((c) => c !== 0);

export function clearColors(state: GameState): GameState {
  if (!hasColors(state)) return state;
  return { ...state, colors: new Array<number>(state.colors.length).fill(0) };
}

export interface NotesCheck {
  /** Per cell, the notes (bitmask) whose digit is already placed in its row, column or box. */
  impossible: number[];
  /** The same for corner notes. */
  impossibleCorners: number[];
  /** Empty cells with notes that leave out the correct digit. */
  missing: number[];
}

/**
 * Problems in the notes of empty cells. Impossible notes are judged against every
 * placed digit, right or wrong, so the check never reveals a hidden mistake.
 */
export function checkNotes(state: GameState): NotesCheck {
  const impossible = new Array<number>(state.notes.length).fill(0);
  const impossibleCorners = new Array<number>(state.notes.length).fill(0);
  const missing: number[] = [];
  state.notes.forEach((notes, cell) => {
    const corners = state.corners[cell]!;
    if ((notes === 0 && corners === 0) || state.values[cell] !== 0) return;
    let used = 0;
    for (const peer of geometryOf(state.puzzle).peers[cell]!) used |= digitBit(state.values[peer]!);
    impossible[cell] = notes & used;
    impossibleCorners[cell] = corners & used;
    // Corner notes only say where a digit may go, so only grid or centre notes can miss it.
    if (notes !== 0 && (notes & digitBit(state.puzzle.solution[cell]!)) === 0) missing.push(cell);
  });
  return { impossible, impossibleCorners, missing };
}

// ---------------------------------------------------------------------------
// Internal helpers

type Marks = Pick<GameState, 'values' | 'notes' | 'corners'>;

const snapshot = ({ values, notes, corners }: Marks, cell: number): CellSnapshot => ({
  cell,
  value: values[cell]!,
  notes: notes[cell]!,
  corners: corners[cell]!,
});

function applySnapshots(state: Marks, snapshots: CellSnapshot[]): Marks {
  const values = [...state.values];
  const notes = [...state.notes];
  const corners = [...state.corners];
  for (const s of snapshots) {
    values[s.cell] = s.value;
    notes[s.cell] = s.notes;
    corners[s.cell] = s.corners ?? 0;
  }
  return { values, notes, corners };
}

/** Whether a cell holds a value or any note. */
export const hasMarks = (state: Marks, cell: number): boolean =>
  state.values[cell] !== 0 || state.notes[cell] !== 0 || state.corners[cell] !== 0;

const isSolved = (values: number[], solution: number[]): boolean =>
  values.every((v, i) => v === solution[i]);

/** Sets a digit in a cell, clears the cell's notes and optionally the digit from peer notes. */
function writeDigit(state: GameState, cell: number, digit: number, kind: Move['kind']) {
  const next: Marks = {
    values: [...state.values],
    notes: [...state.notes],
    corners: [...state.corners],
  };
  const bit = digitBit(digit);
  const touched = new Set([cell]);
  if (digit !== 0 && state.rules.autoRemoveNotes) {
    for (const peer of geometryOf(state.puzzle).peers[cell]!)
      if ((next.notes[peer]! | next.corners[peer]!) & bit) touched.add(peer);
  }
  const before = [...touched].map((c) => snapshot(next, c));
  next.values[cell] = digit;
  next.notes[cell] = 0;
  next.corners[cell] = 0;
  if (digit !== 0 && state.rules.autoRemoveNotes) {
    for (const c of touched) {
      if (c === cell) continue;
      next.notes[c]! &= ~bit;
      next.corners[c]! &= ~bit;
    }
  }
  const after = [...touched].map((c) => snapshot(next, c));
  return { ...next, move: { kind, before, after } satisfies Move };
}

/**
 * History after a new move. A move made after undoing past the bookmark drops the
 * moves to redo, so the board can never get back to the bookmark: it is removed.
 */
function pushMove(state: GameState, move: Move): Pick<GameState, 'undo' | 'redo' | 'bookmark'> {
  const lost = state.bookmark !== null && state.bookmark > state.undo.length;
  return { undo: [...state.undo, move], redo: [], bookmark: lost ? null : state.bookmark };
}

function finish(state: GameState, now: string): GameState {
  if (state.status !== 'playing') return { ...state, updatedAt: now };
  if (isSolved(state.values, state.puzzle.solution))
    return { ...state, status: 'won', updatedAt: now };
  const limit = state.rules.mistakeLimit;
  if (limit !== null && state.mistakes >= limit)
    return { ...state, status: 'lost', updatedAt: now };
  return { ...state, updatedAt: now };
}

// ---------------------------------------------------------------------------
// Actions

/** Places `digit`, or clears the cell when it already holds that digit. Wrong digits count as mistakes. */
export function enterDigit(state: GameState, cell: number, digit: Digit, now: string): GameState {
  if (!isEditable(state, cell) || !fitsBoard(state, digit)) return state;
  if (state.values[cell] === digit) return eraseCell(state, cell, now);

  const { move, ...marks } = writeDigit(state, cell, digit, 'value');
  const wrong = state.rules.validation === 'immediate' && digit !== state.puzzle.solution[cell];
  return finish(
    {
      ...state,
      ...marks,
      mistakes: state.mistakes + (wrong ? 1 : 0),
      ...pushMove(state, move),
    },
    now,
  );
}

/** Grid or centre notes (candidates), or corner notes (D-026). */
export type NoteKind = 'notes' | 'corners';

/** Toggles a note in an empty cell. */
export function toggleNote(
  state: GameState,
  cell: number,
  digit: Digit,
  now: string,
  kind: NoteKind = 'notes',
): GameState {
  return toggleNotes(state, [cell], digit, now, kind);
}

/**
 * Toggles a note in several empty cells as one move: removed from all of them
 * when every one already has it, otherwise added to those that lack it.
 */
export function toggleNotes(
  state: GameState,
  cells: readonly number[],
  digit: Digit,
  now: string,
  kind: NoteKind = 'notes',
): GameState {
  if (!fitsBoard(state, digit)) return state;
  const targets = cells.filter((c) => isEditable(state, c) && state.values[c] === 0);
  const bit = digitBit(digit);
  const marks = state[kind];
  const add = targets.some((c) => (marks[c]! & bit) === 0);
  const changed = targets.filter((c) => ((marks[c]! & bit) === 0) === add);
  if (changed.length === 0) return state;
  const before = changed.map((c) => snapshot(state, c));
  const toggled = [...marks];
  for (const c of changed) toggled[c]! ^= bit;
  const next = { ...state, [kind]: toggled };
  const after = changed.map((c) => snapshot(next, c));
  return {
    ...next,
    ...pushMove(state, { kind: 'note', before, after }),
    updatedAt: now,
  };
}

/** Clears the value, or all notes, of an editable cell. */
export function eraseCell(state: GameState, cell: number, now: string): GameState {
  return eraseCells(state, [cell], now);
}

/** Clears the values and notes of several editable cells as one move. */
export function eraseCells(state: GameState, cells: readonly number[], now: string): GameState {
  const changed = cells.filter((c) => isEditable(state, c) && hasMarks(state, c));
  if (changed.length === 0) return state;
  const before = changed.map((c) => snapshot(state, c));
  const next: Marks = {
    values: [...state.values],
    notes: [...state.notes],
    corners: [...state.corners],
  };
  for (const c of changed) {
    next.values[c] = 0;
    next.notes[c] = 0;
    next.corners[c] = 0;
  }
  const after = changed.map((c) => snapshot(next, c));
  return {
    ...state,
    ...next,
    ...pushMove(state, { kind: 'erase', before, after }),
    updatedAt: now,
  };
}

/**
 * Sets the notes (grid or centre) of every empty cell to the digits not yet used
 * in its row, column and box. Corner notes are left as they are.
 */
export function autoFillNotes(state: GameState, now: string): GameState {
  if (state.status !== 'playing') return state;
  const notes = [...state.notes];
  const before: CellSnapshot[] = [];
  const after: CellSnapshot[] = [];
  const geometry = geometryOf(state.puzzle);
  for (let cell = 0; cell < geometry.cellCount; cell++) {
    if (state.values[cell] !== 0) continue;
    let used = 0;
    for (const peer of geometryOf(state.puzzle).peers[cell]!) used |= digitBit(state.values[peer]!);
    const candidates = geometry.allDigitsMask & ~used;
    if (candidates === notes[cell]) continue;
    before.push(snapshot({ ...state, notes }, cell));
    notes[cell] = candidates;
    after.push(snapshot({ ...state, notes }, cell));
  }
  if (before.length === 0) return state;
  return {
    ...state,
    notes,
    ...pushMove(state, { kind: 'note', before, after }),
    updatedAt: now,
  };
}

export interface HintResult {
  state: GameState;
  /** The cell that received the hint, or null if no hint was given. */
  cell: number | null;
  /** Why the digit goes there; null when no hint was given. */
  reason: HintReason | null;
}

/**
 * Step-by-step hint stages: where to look (the unit of a hidden single), which
 * cell, and finally the digit (the only stage that uses a hint).
 */
export type HintStep = 'area' | 'cell' | 'digit';

export interface HintPlan extends Hint {
  steps: HintStep[];
}

/**
 * Chooses the next hint: the correct digit for `selected` when it is editable
 * and not already correct; otherwise the cell a human would most easily solve
 * next. Null when no hint can be given.
 */
export function planHint(state: GameState, selected: number | null): HintPlan | null {
  if (state.status !== 'playing' || hintsRemaining(state) === 0) return null;
  const useSelected =
    selected !== null &&
    isEditable(state, selected) &&
    state.values[selected] !== state.puzzle.solution[selected];
  const found = findHint(
    state.values,
    state.puzzle.solution,
    useSelected ? selected : null,
    geometryOf(state.puzzle),
  );
  if (!found) return null;
  // A selected cell already says where to look, and with no simple reason there is nothing to add.
  const { single } = found.reason;
  const steps: HintStep[] = [];
  if (!useSelected && single?.kind === 'hidden') steps.push('area');
  if (!useSelected || single) steps.push('cell');
  steps.push('digit');
  return { ...found, steps };
}

/**
 * The technique a hint stands for: the hardest one needed first, else the single
 * that places the digit; null when there is no simple reason.
 */
export function hintTechnique({ single, after }: HintReason): Technique | null {
  if (after) return after;
  if (single?.kind === 'hidden') return 'hiddenSingle';
  return single?.kind === 'naked' ? 'nakedSingle' : null;
}

/** Reveals the planned hint's digit (by default, the next hint for `selected`). */
export function useHint(
  state: GameState,
  selected: number | null,
  now: string,
  plan: Hint | null = planHint(state, selected),
): HintResult {
  if (
    !plan ||
    state.status !== 'playing' ||
    hintsRemaining(state) === 0 ||
    !isEditable(state, plan.cell)
  )
    return { state, cell: null, reason: null };
  const target = plan.cell;

  const { move, ...marks } = writeDigit(state, target, state.puzzle.solution[target]!, 'hint');
  const technique = hintTechnique(plan.reason);
  const next = finish(
    {
      ...state,
      ...marks,
      hintCells: [...state.hintCells, target],
      hintTechniques: technique ? [...state.hintTechniques, technique] : state.hintTechniques,
      hintsUsed: state.hintsUsed + 1,
      ...pushMove(state, move),
    },
    now,
  );
  return { state: next, cell: target, reason: plan.reason };
}

/** Reverts the last move. Mistakes and hints already used are not refunded. */
export function undo(state: GameState, now: string): GameState {
  const move = state.undo.at(-1);
  if (state.status !== 'playing' || !move) return state;
  const cell = move.before[0]!.cell;
  return {
    ...state,
    ...applySnapshots(state, move.before),
    hintCells: move.kind === 'hint' ? state.hintCells.filter((c) => c !== cell) : state.hintCells,
    undo: state.undo.slice(0, -1),
    redo: [...state.redo, move],
    updatedAt: now,
  };
}

/** Re-applies the last undone move. Redoing a wrong digit does not count as a new mistake. */
export function redo(state: GameState, now: string): GameState {
  const move = state.redo.at(-1);
  if (state.status !== 'playing' || !move) return state;
  const cell = move.after[0]!.cell;
  return finish(
    {
      ...state,
      ...applySnapshots(state, move.after),
      hintCells: move.kind === 'hint' ? [...state.hintCells, cell] : state.hintCells,
      undo: [...state.undo, move],
      redo: state.redo.slice(0, -1),
    },
    now,
  );
}

/**
 * The board at every point of a game, for a fast replay: the givens, then the
 * board after each move kept in the history (moves taken back are not shown).
 * Colour marks are not part of the history, so frames have none.
 */
export function replayFrames(game: GameState): GameState[] {
  const empty = () => new Array<number>(game.puzzle.givens.length).fill(0);
  let frame: GameState = {
    ...game,
    values: [...game.puzzle.givens],
    notes: empty(),
    corners: empty(),
    colors: empty(),
    hintCells: [],
  };
  const frames = [frame];
  for (const move of game.undo) {
    frame = {
      ...frame,
      ...applySnapshots(frame, move.after),
      hintCells: move.kind === 'hint' ? [...frame.hintCells, move.after[0]!.cell] : frame.hintCells,
    };
    frames.push(frame);
  }
  return frames;
}

/** Remembers the current point of the history, replacing any earlier bookmark. */
export function setBookmark(state: GameState): GameState {
  if (state.status !== 'playing' || state.bookmark === state.undo.length) return state;
  return { ...state, bookmark: state.undo.length };
}

/** Whether there is a bookmark the board is not at. */
export const canGoToBookmark = (state: GameState): boolean =>
  state.status === 'playing' && state.bookmark !== null && state.bookmark !== state.undo.length;

/** Undoes or redoes moves until the board is as it was when the bookmark was set. */
export function goToBookmark(state: GameState, now: string): GameState {
  const target = state.bookmark;
  if (target === null || !canGoToBookmark(state)) return state;
  let next = state;
  while (next.undo.length !== target) {
    const step = next.undo.length > target ? undo(next, now) : redo(next, now);
    if (step === next) break;
    next = step;
  }
  return next;
}

/** Undoes moves until no wrong digit is left on the board; `moves` says how many. */
export function rewindToCorrect(
  state: GameState,
  now: string,
): { state: GameState; moves: number } {
  let next = state;
  let moves = 0;
  while (wrongCells(next).length > 0) {
    const step = undo(next, now);
    if (step === next) break;
    next = step;
    moves++;
  }
  return { state: next, moves };
}

export function addElapsed(state: GameState, ms: number): GameState {
  if (state.status !== 'playing' || ms <= 0) return state;
  return { ...state, elapsedMs: state.elapsedMs + ms };
}
