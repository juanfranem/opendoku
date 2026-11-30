/**
 * Current game session: bridges the UI, the pure domain actions and storage.
 * The domain decides what a move does; this module decides when to save,
 * when time runs and what happens when a game ends.
 */
import { colOf, rowOf, type Digit } from '../domain/board';
import { dailyChallenge } from '../domain/daily';
import type { Difficulty } from '../domain/difficulty';
import {
  addElapsed,
  autoFillNotes,
  createGame,
  enterDigit,
  eraseCell,
  isBoardFull,
  isEditable,
  redo,
  restartGame,
  toggleNote,
  undo,
  useHint,
  wrongCells,
  type GameSource,
  type GameState,
} from '../domain/game';
import { newlyUnlocked, type AchievementId } from '../domain/achievements';
import type { Puzzle } from '../domain/generator';
import type { HintReason } from '../domain/hints';
import { t, tCount } from '../i18n/index.svelte';
import { navigate } from '../router.svelte';
import type { GameRecord } from '../storage/db';
import { requestPersistentStorageOnce } from '../storage/persistence';
import {
  addRecord,
  allRecords,
  deleteCurrentGame,
  loadCurrentGame,
  saveCurrentGame,
} from '../storage/repositories';
import { generateInWorker } from '../workers/generator-client';
import { takePuzzle } from './puzzles';
import { settings } from './settings.svelte';
import { feedback } from './feedback';
import { showToast } from './toast.svelte';

const SAVE_DELAY_MS = 400;

export interface GameResult {
  record: GameRecord;
  personalBest: boolean;
  /** Achievements this game unlocked. */
  achievements: AchievementId[];
}

interface Session {
  game: GameState | null;
  selected: number | null;
  notesMode: boolean;
  /** Digit picked on the pad in "number first" input mode. */
  pickedDigit: Digit | null;
  paused: boolean;
  loading: boolean;
  lastResult: GameResult | null;
  /** Polite screen-reader announcement; changes trigger a new announcement. */
  announcement: string;
  /** Increments on every mistake so the UI can replay the error animation. */
  mistakeTick: number;
  /** Shows wrong cells after a board check (on-completion validation) until the next move. */
  revealMistakes: boolean;
}

export const session = $state<Session>({
  game: null,
  selected: null,
  notesMode: false,
  pickedDigit: null,
  paused: false,
  loading: false,
  lastResult: null,
  announcement: '',
  mistakeTick: 0,
  revealMistakes: false,
});

const now = (): string => new Date().toISOString();
const newId = (): string => crypto.randomUUID();

// ---------------------------------------------------------------------------
// Persistence

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleSave(): void {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, SAVE_DELAY_MS);
}

export function flushSave(): void {
  clearTimeout(saveTimer);
  const game = session.game;
  if (game?.status === 'playing') void saveCurrentGame($state.snapshot(game) as GameState);
}

export async function initGameSession(): Promise<void> {
  session.game = await loadCurrentGame();
}

// ---------------------------------------------------------------------------
// Timer: time only runs while the game screen is visible and not paused.

let lastTick: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;

function tick(): void {
  const t0 = performance.now();
  if (lastTick !== null && session.game) {
    session.game = addElapsed(session.game, t0 - lastTick);
    scheduleSave();
  }
  lastTick = t0;
}

function startClock(): void {
  stopClock();
  lastTick = performance.now();
  timer = setInterval(tick, 1000);
}

function stopClock(): void {
  if (timer !== undefined) tick();
  clearInterval(timer);
  timer = undefined;
  lastTick = null;
}

/** Called by the game screen when it becomes visible/active. */
export function resume(): void {
  if (session.game?.status !== 'playing') return;
  session.paused = false;
  startClock();
}

export function pause(): void {
  if (!session.game || session.paused) return;
  stopClock();
  session.paused = true;
  flushSave();
}

/** Called when leaving the game screen without pausing (e.g. back to Home). */
export function suspend(): void {
  stopClock();
  flushSave();
}

// ---------------------------------------------------------------------------
// Game lifecycle

/** Starts a random game of the given difficulty. */
export function startNewGame(difficulty: Difficulty): Promise<void> {
  return begin(() => takePuzzle(difficulty), { kind: 'random' });
}

/** Starts the daily challenge for a date (YYYY-MM-DD); `practice` replays a past day off the record. */
export function startDailyGame(date: string, practice = false): Promise<void> {
  const { difficulty, seed } = dailyChallenge(date);
  return begin(() => generateInWorker(difficulty, seed), {
    kind: practice ? 'dailyPractice' : 'daily',
    date,
  });
}

/** Starts a validated custom puzzle (entered or opened from a share link). */
export function startCustomGame(puzzle: Puzzle): Promise<void> {
  return begin(() => Promise.resolve(puzzle), { kind: 'custom' });
}

async function begin(getPuzzle: () => Promise<Puzzle>, source: GameSource): Promise<void> {
  session.loading = true;
  try {
    const puzzle = await getPuzzle();
    session.game = createGame({
      id: newId(),
      puzzle,
      // Rules are fixed when the game starts; changing settings later affects new games only.
      rules: {
        mistakeLimit: settings.mistakeLimit,
        hintLimit: settings.hintLimit,
        autoRemoveNotes: settings.autoRemoveNotes,
        validation: settings.validation,
      },
      source,
      now: now(),
    });
    session.selected = null;
    session.notesMode = false;
    session.pickedDigit = null;
    session.paused = false;
    session.revealMistakes = false;
    flushSave();
    navigate('game', { replace: true });
  } finally {
    session.loading = false;
  }
}

export function restart(): void {
  if (!session.game) return;
  session.game = restartGame(session.game, newId(), now());
  session.selected = null;
  session.notesMode = false;
  session.pickedDigit = null;
  session.revealMistakes = false;
  flushSave();
  resume();
}

/** Abandons the current game. Abandoned games are not recorded. */
export async function quit(): Promise<void> {
  stopClock();
  session.game = null;
  session.paused = false;
  await deleteCurrentGame();
  navigate('home', { replace: true });
}

async function finish(game: GameState): Promise<void> {
  stopClock();
  const record: GameRecord = {
    id: game.id,
    difficulty: game.puzzle.difficulty,
    result: game.status === 'won' ? 'won' : 'lost',
    elapsedMs: Math.round(game.elapsedMs),
    mistakes: game.mistakes,
    hintsUsed: game.hintsUsed,
    // Plain copy: IndexedDB cannot store Svelte's reactive proxies.
    source: $state.snapshot(game.source),
    finishedAt: game.updatedAt,
  };
  const previous = await allRecords();
  const bestBefore = Math.min(
    ...previous
      .filter((r) => r.result === 'won' && r.difficulty === record.difficulty)
      .map((r) => r.elapsedMs),
  );
  await addRecord(record);
  await deleteCurrentGame();
  session.lastResult = {
    record,
    personalBest: record.result === 'won' && record.elapsedMs < bestBefore,
    achievements: newlyUnlocked(previous, record),
  };
  session.game = null;
  session.paused = false;
  navigate('results', { replace: true });
}

// ---------------------------------------------------------------------------
// Moves

function apply(next: GameState): void {
  const before = session.game;
  if (!before || next === before) return;
  session.game = next;
  session.revealMistakes = false;
  feedback(next.status === 'won' ? 'success' : next.mistakes > before.mistakes ? 'error' : 'input');
  if (next.mistakes > before.mistakes) {
    session.mistakeTick++;
    session.announcement = t('game.announce.mistake', {
      count: next.mistakes,
    });
  }
  void requestPersistentStorageOnce();
  if (next.status !== 'playing') void finish(next);
  else {
    scheduleSave();
    // On-completion validation: a full but unsolved board is checked automatically.
    if (next.rules.validation === 'onCompletion' && isBoardFull(next) && !isBoardFull(before))
      checkBoard();
  }
}

const canPlay = (): boolean => session.game?.status === 'playing' && !session.paused;

export function select(cell: number): void {
  session.selected = cell;
}

export function moveSelection(dRow: number, dCol: number): void {
  const cell = session.selected ?? 40;
  const row = (rowOf(cell) + dRow + 9) % 9;
  const col = (colOf(cell) + dCol + 9) % 9;
  session.selected = row * 9 + col;
}

export function toggleNotesMode(): void {
  session.notesMode = !session.notesMode;
}

/** Enters a digit, or toggles it as a note in notes mode (or when `asNote` is forced). */
export function inputDigit(digit: Digit, asNote = false): void {
  const { game, selected } = session;
  if (!canPlay() || !game || selected === null) return;
  const note = asNote || session.notesMode;
  apply(note ? toggleNote(game, selected, digit, now()) : enterDigit(game, selected, digit, now()));
}

const numberFirst = (): boolean => settings.inputMode === 'digit';

/** Digit picked on the pad, when "number first" input is on. */
export const activeDigit = (): Digit | null => (numberFirst() ? session.pickedDigit : null);

/** A number-pad key: enters the digit in the selected cell, or picks it in "number first" mode. */
export function pressPadDigit(digit: Digit): void {
  if (numberFirst()) session.pickedDigit = session.pickedDigit === digit ? null : digit;
  else inputDigit(digit);
}

/** A tap on a cell: selects it and, in "number first" mode, enters the picked digit there. */
export function tapCell(cell: number): void {
  select(cell);
  const digit = activeDigit();
  if (digit !== null && session.game && isEditable(session.game, cell)) inputDigit(digit);
}

export function erase(): void {
  const { game, selected } = session;
  if (!canPlay() || !game || selected === null) return;
  apply(eraseCell(game, selected, now()));
}

export function hint(): void {
  const game = session.game;
  if (!canPlay() || !game) return;
  const result = useHint(game, session.selected, now());
  if (result.cell === null) return;
  session.selected = result.cell;
  const digit = result.state.values[result.cell]!;
  const explanation = result.reason && explainHint(digit, result.reason);
  apply(result.state);
  // The toast is a polite live region, so it replaces the plain announcement.
  if (explanation) showToast(explanation, 8000);
  else session.announcement = t('game.announce.hint');
}

function explainHint(digit: number, reason: HintReason): string | null {
  const { single, after } = reason;
  if (!single) return null;
  const why =
    single.kind === 'hidden'
      ? t('hint.hidden', { digit, unit: t(`hint.unit.${single.unit}`) })
      : t('hint.naked', { digit });
  return after ? `${why} ${t('hint.after', { technique: t(`technique.${after}`) })}` : why;
}

export function fillNotes(): void {
  if (session.game?.status === 'playing') apply(autoFillNotes(session.game, now()));
}

/** Highlights wrong cells (used with on-completion validation). */
export function checkBoard(): void {
  const game = session.game;
  if (!game) return;
  const wrong = wrongCells(game).length;
  session.revealMistakes = wrong > 0;
  // The toast is a polite live region, so screen readers announce it too.
  showToast(wrong === 0 ? t('game.check.correct') : tCount('game.check.wrong', wrong));
}

export function undoMove(): void {
  if (canPlay() && session.game) apply(undo(session.game, now()));
}

export function redoMove(): void {
  if (canPlay() && session.game) apply(redo(session.game, now()));
}

export const selectedIsEditable = (): boolean =>
  session.game !== null && session.selected !== null && isEditable(session.game, session.selected);
