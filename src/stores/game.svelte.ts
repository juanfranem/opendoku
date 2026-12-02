/**
 * Current game session: bridges the UI, the pure domain actions and storage.
 * The domain decides what a move does; this module decides when to save,
 * when time runs and what happens when a game ends.
 */
import { bitCount, geometryOf, type Digit } from '../domain/board';
import { dailyChallenge, weeklyChallenge } from '../domain/daily';
import type { Difficulty } from '../domain/difficulty';
import {
  addElapsed,
  autoFillNotes,
  canGoToBookmark,
  checkNotes,
  clearColors,
  createGame,
  cycleColor,
  enterDigit,
  eraseCells,
  goToBookmark,
  isBoardFull,
  isEditable,
  planHint,
  redo,
  restartGame,
  rewindToCorrect,
  setBookmark,
  slotOf,
  toggleNote,
  toggleNotes,
  undo,
  useHint,
  wrongCells,
  type GameSource,
  type GameState,
  type HintPlan,
  type NoteKind,
  type NotesCheck,
} from '../domain/game';
import { newlyUnlocked, type AchievementId } from '../domain/achievements';
import type { Puzzle } from '../domain/generator';
import type { HintReason } from '../domain/hints';
import { pickDrillSeed, techniqueLevel } from '../domain/learn';
import type { Technique } from '../domain/solver/techniques';
import { t, tCount } from '../i18n/index.svelte';
import { navigate } from '../router.svelte';
import type { GameRecord } from '../storage/db';
import { requestPersistentStorageOnce } from '../storage/persistence';
import {
  addRecord,
  allRecords,
  deleteSavedGame,
  loadSavedGames,
  saveGame,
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
  /** The finished game: its puzzle for "Challenge a friend", its moves for the replay. */
  game: GameState;
}

interface Session {
  /** The game being played, or the one Continue resumes (the most recently played). */
  game: GameState | null;
  /** The other unfinished games, one per slot (D-021), most recently played first. */
  otherGames: GameState[];
  selected: number | null;
  /** Cells selected together by dragging or Shift+arrows (two or more, `selected` among them); empty otherwise. */
  group: readonly number[];
  notesMode: boolean;
  /** With the "corner and centre" note style, notes mode writes corner notes (D-026). */
  cornerNotes: boolean;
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
  /** Cells highlighted by the "where to look" step of a step-by-step hint. */
  hintArea: readonly number[] | null;
  /** Problems found by "Check notes", shown until the next move. */
  notesCheck: NotesCheck | null;
}

export const session = $state<Session>({
  game: null,
  otherGames: [],
  selected: null,
  group: [],
  notesMode: false,
  cornerNotes: false,
  pickedDigit: null,
  paused: false,
  loading: false,
  lastResult: null,
  announcement: '',
  mistakeTick: 0,
  revealMistakes: false,
  hintArea: null,
  notesCheck: null,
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
  if (game?.status === 'playing') void saveGame($state.snapshot(game) as GameState);
}

export async function initGameSession(): Promise<void> {
  const games = (await loadSavedGames()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  session.game = games[0] ?? null;
  session.otherGames = games.slice(1);
}

/** Every unfinished game, the active one first. */
export const savedGames = (): GameState[] =>
  [session.game, ...session.otherGames].filter(
    (g): g is GameState => g !== null && g.status === 'playing',
  );

/** The unfinished game saved in a slot (see `slotOf`), if any. */
export const savedGameIn = (slot: string): GameState | undefined =>
  savedGames().find((g) => slotOf(g) === slot);

/**
 * Makes `game` the active game. The previous one stays saved in its slot, unless
 * `game` takes that slot (a new game replaces the old one of its slot).
 */
function activate(game: GameState): void {
  flushSave();
  session.otherGames = savedGames().filter((g) => g !== game && slotOf(g) !== slotOf(game));
  session.game = game;
}

/** After the active game ends: the most recently played other game becomes active. */
function promoteNext(): void {
  const [next = null, ...rest] = session.otherGames;
  session.game = next;
  session.otherGames = rest;
}

/** Clears selection, input mode and the marks of checks and hints for a game that (re)starts. */
function resetBoardUi(): void {
  session.selected = null;
  session.group = [];
  session.notesMode = false;
  session.cornerNotes = false;
  session.pickedDigit = null;
  clearHintSteps();
  session.revealMistakes = false;
  session.notesCheck = null;
}

/** Resumes the unfinished game of a slot. */
export function resumeSaved(slot: string, { replace = false } = {}): void {
  const game = savedGameIn(slot);
  if (!game) return;
  if (game !== session.game) {
    activate(game);
    resetBoardUi();
  }
  session.paused = false;
  navigate('game', { replace });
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
  return begin(() => takePuzzle(difficulty, settings.variant), { kind: 'random' });
}

/** Starts the daily challenge for a date (YYYY-MM-DD); `practice` replays a past day off the record. */
export function startDailyGame(date: string, practice = false): Promise<void> {
  const { difficulty, seed } = dailyChallenge(date);
  return begin(() => generateInWorker(difficulty, seed), {
    kind: practice ? 'dailyPractice' : 'daily',
    date,
  });
}

/** Starts the weekly challenge of the week that contains a date (YYYY-MM-DD). */
export function startWeeklyGame(date: string): Promise<void> {
  const { week, difficulty, seed, variant } = weeklyChallenge(date);
  return begin(() => generateInWorker(difficulty, seed, variant), { kind: 'weekly', week });
}

/** Starts a validated custom puzzle (entered or opened from a share link, maybe with a time to beat). */
export function startCustomGame(puzzle: Puzzle, target: number | null = null): Promise<void> {
  return begin(
    () => Promise.resolve(puzzle),
    target === null ? { kind: 'custom' } : { kind: 'custom', target },
  );
}

/** The seed of the last drill started, so the next one of the technique is another puzzle. */
let lastDrill: string | undefined;

/** Starts a technique drill: a puzzle that needs the technique (Learn techniques). */
export function startDrill(technique: Technique): Promise<void> {
  const seed = pickDrillSeed(technique, Math.random, lastDrill);
  lastDrill = seed;
  return begin(() => generateInWorker(techniqueLevel(technique), seed), {
    kind: 'drill',
    technique,
  });
}

async function begin(getPuzzle: () => Promise<Puzzle>, source: GameSource): Promise<void> {
  session.loading = true;
  try {
    const puzzle = await getPuzzle();
    const game = createGame({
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
    activate(game);
    resetBoardUi();
    session.paused = false;
    flushSave();
    navigate('game', { replace: true });
  } finally {
    session.loading = false;
  }
}

export function restart(): void {
  if (!session.game) return;
  session.game = restartGame(session.game, newId(), now());
  resetBoardUi();
  flushSave();
  resume();
}

/** Abandons the current game. Abandoned games are not recorded; other saved games stay. */
export async function quit(): Promise<void> {
  stopClock();
  const game = session.game;
  promoteNext();
  session.paused = false;
  if (game) await deleteSavedGame(slotOf(game));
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
    hintTechniques: [...game.hintTechniques],
    // Plain copy: IndexedDB cannot store Svelte's reactive proxies.
    source: $state.snapshot(game.source),
    finishedAt: game.updatedAt,
  };
  // 6 × 6 games are not recorded: their times and wins would mix with 9 × 9 ones (D-020).
  const recorded = game.puzzle.variant !== 'six';
  const previous = await allRecords();
  const bestBefore = Math.min(
    ...previous
      .filter((r) => r.result === 'won' && r.difficulty === record.difficulty)
      .map((r) => r.elapsedMs),
  );
  if (recorded) await addRecord(record);
  await deleteSavedGame(slotOf(game));
  session.lastResult = {
    record,
    personalBest: recorded && record.result === 'won' && record.elapsedMs < bestBefore,
    achievements: recorded ? newlyUnlocked(previous, record) : [],
    // Plain copy: the session's game is a reactive proxy that the next game replaces.
    game: $state.snapshot(game),
  };
  promoteNext();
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
  session.notesCheck = null;
  // Any change to the board makes a hint in progress out of date.
  clearHintSteps();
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
  // Leaving the cell a step-by-step hint pointed at starts the next hint afresh.
  if (pendingHint?.plan.steps[pendingHint.step - 1] === 'cell' && cell !== pendingHint.plan.cell)
    clearHintSteps();
  session.selected = cell;
  session.group = [];
}

/** Selects several cells together (the last one gets the focus); one cell is a plain selection. */
export function selectGroup(cells: readonly number[]): void {
  const unique = cells.filter((c, i) => cells.indexOf(c) === i);
  const last = unique.at(-1);
  if (last === undefined) return;
  select(last);
  if (unique.length < 2) return;
  session.group = unique;
  session.announcement = t('game.announce.group', { count: unique.length });
}

/** Shift+arrow: adds the next cell in that direction to the selected cells. */
export function extendSelection(dRow: number, dCol: number): void {
  const from = session.selected;
  if (from === null) return moveSelection(dRow, dCol);
  const cells = session.group.length > 0 ? session.group : [from];
  selectGroup([
    ...cells.filter((c) => c !== neighbour(from, dRow, dCol)),
    neighbour(from, dRow, dCol),
  ]);
}

/** The next cell in a direction, wrapping at the edges of the board. */
function neighbour(cell: number, dRow: number, dCol: number): number {
  const { size, rowOf, colOf } = session.game ? geometryOf(session.game.puzzle) : CLASSIC_BOARD;
  return ((rowOf(cell) + dRow + size) % size) * size + ((colOf(cell) + dCol + size) % size);
}

const CLASSIC_BOARD = geometryOf({});

export function moveSelection(dRow: number, dCol: number): void {
  const cells = session.game?.values.length ?? CLASSIC_BOARD.cellCount;
  // With nothing selected, start from the centre of the board.
  select(neighbour(session.selected ?? Math.floor(cells / 2), dRow, dCol));
}

const cornerCentre = (): boolean => settings.noteStyle === 'cornerCentre';

/** Whether notes mode writes corner notes now. */
export const writesCorners = (): boolean =>
  cornerCentre() && session.notesMode && session.cornerNotes;

/**
 * Notes mode on or off. With corner and centre notes it goes off → centre →
 * corner → off (D-026).
 */
export function toggleNotesMode(): void {
  if (!cornerCentre() || !session.notesMode) {
    session.notesMode = !session.notesMode;
    session.cornerNotes = false;
  } else if (!session.cornerNotes) session.cornerNotes = true;
  else {
    session.notesMode = false;
    session.cornerNotes = false;
  }
}

/**
 * Enters a digit, or toggles it as a note in notes mode (or when `asNote` is forced:
 * a corner note with corner and centre notes, D-026).
 * With several cells selected, it always toggles the note in all of them.
 */
export function inputDigit(digit: Digit, asNote = false): void {
  const { game, selected } = session;
  if (!canPlay() || !game || selected === null) return;
  const kind: NoteKind = (asNote && cornerCentre()) || writesCorners() ? 'corners' : 'notes';
  if (session.group.length > 0) return apply(toggleNotes(game, session.group, digit, now(), kind));
  const note = asNote || session.notesMode;
  apply(
    note
      ? toggleNote(game, selected, digit, now(), kind)
      : enterDigit(game, selected, digit, now()),
  );
}

const numberFirst = (): boolean => settings.inputMode === 'digit';

/** Digit picked on the pad, when "number first" input is on. */
export const activeDigit = (): Digit | null => (numberFirst() ? session.pickedDigit : null);

/** A number-pad key: enters the digit in the selected cell, or picks it in "number first" mode. */
export function pressPadDigit(digit: Digit): void {
  if (numberFirst() && session.group.length === 0)
    session.pickedDigit = session.pickedDigit === digit ? null : digit;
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
  apply(eraseCells(game, session.group.length > 0 ? session.group : [selected], now()));
}

// Step-by-step hints: the plan is fixed at the first press and dropped on any board change.
let pendingHint: { plan: HintPlan; step: number } | null = null;

function clearHintSteps(): void {
  pendingHint = null;
  session.hintArea = null;
}

function hintInProgress(game: GameState): { plan: HintPlan; step: number } | null {
  if (!pendingHint) {
    const plan = planHint(game, session.selected);
    pendingHint = plan && { plan, step: 0 };
  }
  return pendingHint;
}

const stepByStep = (): boolean => settings.hintStyle === 'steps';

/** Whether the next press of Hint places a digit (and so uses a hint). */
export function nextHintPlaces(): boolean {
  const game = session.game;
  if (!game || !stepByStep()) return true;
  const progress = hintInProgress(game);
  return !progress || progress.plan.steps[progress.step] === 'digit';
}

export function hint(): void {
  const game = session.game;
  if (!canPlay() || !game) return;
  const progress = stepByStep() ? hintInProgress(game) : null;
  const step = progress?.plan.steps[progress.step];
  if (progress && step !== 'digit' && step !== undefined) {
    progress.step++;
    showToast(hintStepText(progress.plan, step), 8000);
    if (step === 'area') {
      const { single } = progress.plan.reason;
      session.hintArea = single?.kind === 'hidden' ? single.cells : null;
    } else {
      session.hintArea = null;
      session.selected = progress.plan.cell;
      session.group = [];
    }
    return;
  }
  const plan = progress?.plan;
  clearHintSteps();
  const result = useHint(game, session.selected, now(), plan);
  if (result.cell === null) return;
  session.selected = result.cell;
  session.group = [];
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

/** Text for the "where to look" and "which cell" steps of a step-by-step hint. */
function hintStepText({ reason }: HintPlan, step: 'area' | 'cell'): string {
  const { single, after } = reason;
  if (step === 'area') {
    // The area step is only planned for hidden singles.
    const look = t(`hint.step.area.${single?.kind === 'hidden' ? single.unit : 'box'}`);
    return after ? `${look} ${t('hint.after', { technique: t(`technique.${after}`) })}` : look;
  }
  if (single?.kind === 'hidden') return t(`hint.step.cell.${single.unit}`);
  return t(single?.kind === 'naked' ? 'hint.step.cell.naked' : 'hint.step.cell.unknown');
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

/** Cycles the selected cell's colour mark. Marks are annotations, not moves (no history, no sound). */
export function colorSelected(): void {
  const { game, selected } = session;
  if (!canPlay() || !game || selected === null) return;
  session.game = cycleColor(game, selected);
  scheduleSave();
}

export function clearAllColors(): void {
  if (!session.game) return;
  session.game = clearColors(session.game);
  scheduleSave();
}

/** Marks impossible notes and cells whose notes leave out the right number. */
export function reviewNotes(): void {
  const game = session.game;
  if (!game) return;
  const result = checkNotes(game);
  // Corner notes are shown, and so checked, only with corner and centre notes (D-026).
  if (!cornerCentre()) result.impossibleCorners.fill(0);
  const conflicts = [...result.impossible, ...result.impossibleCorners].reduce(
    (sum, mask) => sum + bitCount(mask),
    0,
  );
  const missing = result.missing.length;
  session.notesCheck = conflicts > 0 || missing > 0 ? result : null;
  const parts = [
    conflicts > 0 ? tCount('game.notes.conflicts', conflicts) : '',
    missing > 0 ? tCount('game.notes.missing', missing) : '',
  ].filter(Boolean);
  // The toast is a polite live region, so screen readers announce it too.
  showToast(parts.length ? parts.join(' ') : t('game.notes.fine'), 8000);
}

/** Remembers this point of the game, to come back after trying a guess. */
export function placeBookmark(): void {
  const game = session.game;
  if (game?.status !== 'playing') return;
  session.game = setBookmark(game);
  scheduleSave();
  showToast(t('game.bookmark.set'));
}

export function returnToBookmark(): void {
  const game = session.game;
  if (!game || !canGoToBookmark(game)) return;
  apply(goToBookmark(game, now()));
  showToast(t('game.bookmark.back'));
}

/** Undoes moves until no wrong number is left on the board. */
export function backToCorrect(): void {
  const game = session.game;
  if (game?.status !== 'playing') return;
  const { state, moves } = rewindToCorrect(game, now());
  apply(state);
  showToast(moves === 0 ? t('game.rewind.none') : tCount('game.rewind', moves));
}

export function undoMove(): void {
  if (canPlay() && session.game) apply(undo(session.game, now()));
}

export function redoMove(): void {
  if (canPlay() && session.game) apply(redo(session.game, now()));
}

export const selectedIsEditable = (): boolean =>
  session.game !== null && session.selected !== null && isEditable(session.game, session.selected);
