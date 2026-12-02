/**
 * Backup file format (public contract, see docs/architecture.md#backup-format).
 * Imported files are untrusted: everything is validated and rebuilt field by
 * field before it can reach storage.
 */
import { GEOMETRY, VARIANTS, geometryOf, type Geometry } from '../domain/board';
import { isDifficulty } from '../domain/difficulty';
import {
  COLOR_MARKS,
  VALIDATION_MODES,
  slotOf,
  type GameRules,
  type GameSource,
  type GameState,
  type Move,
} from '../domain/game';
import type { Puzzle } from '../domain/generator';
import { isTechnique, type Technique } from '../domain/solver/techniques';
import {
  ACCENTS,
  BOARD_SIZES,
  BOARD_STYLES,
  DEFAULT_SETTINGS,
  HINT_LIMITS,
  HINT_STYLES,
  INPUT_MODES,
  NOTE_STYLES,
  LOCALE_PREFERENCES,
  MISTAKE_LIMITS,
  NUMBER_SIZES,
  THEMES,
  type GameRecord,
  type Settings,
} from './db';

export const BACKUP_APP = 'opendoku';
/** 2: `savedGames` (one per slot, D-021) instead of version 1's single `currentGame`. */
export const BACKUP_SCHEMA_VERSION = 2;
/** More than every slot there is (6 levels × 4 variants + daily, practice, weekly, drill and custom). */
const MAX_SAVED_GAMES = 50;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export interface BackupData {
  settings: Settings;
  /** Unfinished games, at most one per slot. */
  savedGames: GameState[];
  records: GameRecord[];
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  exportedAt: string;
  appVersion: string;
  data: BackupData;
}

export type BackupError = 'tooLarge' | 'notOpendoku' | 'tooNew' | 'invalid';
export type ParseResult = { ok: true; data: BackupData } | { ok: false; error: BackupError };

export function createBackup(data: BackupData, exportedAt: string, appVersion: string): BackupFile {
  return { app: BACKUP_APP, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt, appVersion, data };
}

export const backupFileName = (date: Date): string =>
  `opendoku-backup-${date.toISOString().slice(0, 10)}.json`;

// ---------------------------------------------------------------------------
// Validation helpers. Each `read*` returns a clean copy or throws `Invalid`.

class Invalid extends Error {}

function fail(): never {
  throw new Invalid();
}

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : fail();

const int = (v: unknown, min: number, max: number): number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : fail();

const num = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fail();

const str = (v: unknown, maxLength = 200): string =>
  typeof v === 'string' && v.length <= maxLength ? v : fail();

const date = (v: unknown): string => (Number.isNaN(Date.parse(str(v))) ? fail() : (v as string));

const bool = (v: unknown): boolean => (typeof v === 'boolean' ? v : fail());

function oneOf<T>(v: unknown, options: readonly T[]): T {
  return options.includes(v as T) ? (v as T) : fail();
}

function list<T>(v: unknown, read: (item: unknown) => T, maxLength: number): T[] {
  return Array.isArray(v) && v.length <= maxLength ? v.map(read) : fail();
}

/** One value per cell of the board (81, or 36 on a 6 × 6 board), each from 0 to `max`. */
const grid = (v: unknown, max: number, cells: number): number[] =>
  list(v, (x) => int(x, 0, max), cells).length === cells ? (v as number[]) : fail();

const technique = (v: unknown): Technique => (isTechnique(v) ? v : fail());

const limit = (v: unknown): number | null => (v === null ? null : int(v, 1, 99));

function readSettings(v: unknown): Settings {
  // Settings added after the backup was made take their defaults.
  const s = { ...DEFAULT_SETTINGS, ...obj(v) };
  return {
    theme: oneOf(s.theme, THEMES),
    locale: oneOf(s.locale, LOCALE_PREFERENCES),
    accent: oneOf(s.accent, ACCENTS),
    boardSize: oneOf(s.boardSize, BOARD_SIZES),
    boardStyle: oneOf(s.boardStyle, BOARD_STYLES),
    mistakeLimit: oneOf(s.mistakeLimit, MISTAKE_LIMITS),
    hintLimit: oneOf(s.hintLimit, HINT_LIMITS),
    highlightPeers: bool(s.highlightPeers),
    highlightSameNumber: bool(s.highlightSameNumber),
    autoRemoveNotes: bool(s.autoRemoveNotes),
    validation: oneOf(s.validation, VALIDATION_MODES),
    confirmErase: bool(s.confirmErase),
    confirmHint: bool(s.confirmHint),
    inputMode: oneOf(s.inputMode, INPUT_MODES),
    // Settings saved before note styles existed used the grid.
    noteStyle: s.noteStyle === undefined ? 'grid' : oneOf(s.noteStyle, NOTE_STYLES),
    hintStyle: oneOf(s.hintStyle, HINT_STYLES),
    cellColors: bool(s.cellColors),
    showTimer: bool(s.showTimer),
    keepAwake: bool(s.keepAwake),
    variant: oneOf(s.variant, VARIANTS),
    sound: bool(s.sound),
    soundInput: bool(s.soundInput),
    soundError: bool(s.soundError),
    soundSuccess: bool(s.soundSuccess),
    vibrateTap: bool(s.vibrateTap),
    vibrateError: bool(s.vibrateError),
    numberSize: oneOf(s.numberSize, NUMBER_SIZES),
    highContrast: bool(s.highContrast),
    reduceMotion: bool(s.reduceMotion),
    largerTargets: bool(s.largerTargets),
  };
}

function readSource(v: unknown): GameSource {
  const s = obj(v);
  if (s.kind === 'random') return { kind: s.kind };
  if (s.kind === 'custom') {
    return s.target === undefined
      ? { kind: s.kind }
      : { kind: s.kind, target: int(s.target, 1000, 359_999_000) };
  }
  if (s.kind === 'daily' || s.kind === 'dailyPractice')
    return { kind: s.kind, date: str(s.date, 10) };
  if (s.kind === 'weekly') return { kind: s.kind, week: str(s.week, 10) };
  if (s.kind === 'drill') return { kind: s.kind, technique: technique(s.technique) };
  return fail();
}

function readRecord(v: unknown): GameRecord {
  const r = obj(v);
  return {
    id: str(r.id),
    difficulty: isDifficulty(r.difficulty) ? r.difficulty : fail(),
    result: oneOf(r.result, ['won', 'lost'] as const),
    elapsedMs: num(r.elapsedMs, 0),
    mistakes: int(r.mistakes, 0, 10_000),
    hintsUsed: int(r.hintsUsed, 0, 81),
    // Records made before hint techniques were kept have none.
    ...(r.hintTechniques === undefined
      ? {}
      : { hintTechniques: list(r.hintTechniques, technique, 81) }),
    source: readSource(r.source),
    finishedAt: date(r.finishedAt),
  };
}

function readPuzzle(v: unknown): Puzzle {
  const p = obj(v);
  // Puzzles without a variant are classic (D-019).
  const variant = p.variant === undefined ? 'classic' : oneOf(p.variant, VARIANTS);
  const { size, cellCount } = GEOMETRY[variant];
  const givens = grid(p.givens, size, cellCount);
  const solution = grid(p.solution, size, cellCount);
  if (solution.some((d) => d === 0) || givens.some((d, i) => d !== 0 && d !== solution[i])) fail();
  return {
    givens: [...givens],
    solution: [...solution],
    difficulty: isDifficulty(p.difficulty) ? p.difficulty : fail(),
    seed: str(p.seed),
    generatorVersion: int(p.generatorVersion, 1, 10_000),
    steps: int(p.steps, 0, 10_000),
    ...(variant === 'classic' ? {} : { variant }),
  };
}

function readRules(v: unknown): GameRules {
  const r = obj(v);
  return {
    mistakeLimit: limit(r.mistakeLimit),
    hintLimit: limit(r.hintLimit),
    autoRemoveNotes: bool(r.autoRemoveNotes),
    // Games saved before validation modes existed used immediate validation.
    validation: r.validation === undefined ? 'immediate' : oneOf(r.validation, VALIDATION_MODES),
  };
}

function readMove(v: unknown, geometry: Geometry): Move {
  const m = obj(v);
  const snapshots = (s: unknown) =>
    list(
      s,
      (x) => {
        const c = obj(x);
        return {
          cell: int(c.cell, 0, geometry.cellCount - 1),
          value: int(c.value, 0, geometry.size),
          notes: int(c.notes, 0, geometry.allDigitsMask),
          // Moves saved before corner notes existed have none.
          ...(c.corners === undefined
            ? {}
            : { corners: int(c.corners, 0, geometry.allDigitsMask) }),
        };
      },
      geometry.cellCount,
    );
  const before = snapshots(m.before);
  const after = snapshots(m.after);
  if (before.length === 0 || before.length !== after.length) fail();
  return { kind: oneOf(m.kind, ['value', 'erase', 'note', 'hint'] as const), before, after };
}

function readGame(v: unknown): GameState {
  const g = obj(v);
  const puzzle = readPuzzle(g.puzzle);
  const geometry = geometryOf(puzzle);
  const { size, cellCount, allDigitsMask } = geometry;
  const values = grid(g.values, size, cellCount);
  if (puzzle.givens.some((d, i) => d !== 0 && values[i] !== d)) fail();
  const hintCells = list(g.hintCells, (c) => int(c, 0, cellCount - 1), cellCount);
  const undo = list(g.undo, (m) => readMove(m, geometry), 10_000);
  const redo = list(g.redo, (m) => readMove(m, geometry), 10_000);
  return {
    id: str(g.id),
    puzzle,
    rules: readRules(g.rules),
    source: readSource(g.source),
    values: [...values],
    notes: [...grid(g.notes, allDigitsMask, cellCount)],
    // Games saved before corner notes existed have none.
    corners:
      g.corners === undefined
        ? new Array<number>(cellCount).fill(0)
        : [...grid(g.corners, allDigitsMask, cellCount)],
    hintCells: [...hintCells],
    // Games saved before hint techniques were kept have none.
    hintTechniques:
      g.hintTechniques === undefined ? [] : list(g.hintTechniques, technique, cellCount),
    // Games saved before colour marks existed have none.
    colors:
      g.colors === undefined
        ? new Array<number>(cellCount).fill(0)
        : [...grid(g.colors, COLOR_MARKS, cellCount)],
    mistakes: int(g.mistakes, 0, 10_000),
    hintsUsed: int(g.hintsUsed, 0, cellCount),
    elapsedMs: num(g.elapsedMs, 0),
    status: oneOf(g.status, ['playing'] as const),
    undo,
    redo,
    // Games saved before bookmarks existed have none.
    bookmark: g.bookmark == null ? null : int(g.bookmark, 0, undo.length + redo.length),
    startedAt: date(g.startedAt),
    updatedAt: date(g.updatedAt),
  };
}

/** Keeps the most recently played game of each slot (a hand-edited file may repeat one). */
function onePerSlot(games: GameState[]): GameState[] {
  const bySlot = new Map<string, GameState>();
  for (const game of games) {
    const kept = bySlot.get(slotOf(game));
    if (!kept || game.updatedAt > kept.updatedAt) bySlot.set(slotOf(game), game);
  }
  return [...bySlot.values()];
}

/** Parses and validates a backup file's text. Never throws. */
export function parseBackup(text: string): ParseResult {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: 'tooLarge' };
  let file: Obj;
  try {
    file = obj(JSON.parse(text));
  } catch {
    return { ok: false, error: 'invalid' };
  }
  if (file.app !== BACKUP_APP) return { ok: false, error: 'notOpendoku' };
  if (!Number.isInteger(file.schemaVersion) || (file.schemaVersion as number) < 1) {
    return { ok: false, error: 'invalid' };
  }
  if ((file.schemaVersion as number) > BACKUP_SCHEMA_VERSION) return { ok: false, error: 'tooNew' };
  try {
    const data = obj(file.data);
    // Version 1 had a single `currentGame` (or null): read it as a list of one.
    const games =
      file.schemaVersion === 1
        ? data.currentGame == null
          ? []
          : [readGame(data.currentGame)]
        : list(data.savedGames, readGame, MAX_SAVED_GAMES);
    return {
      ok: true,
      data: {
        settings: readSettings(data.settings),
        savedGames: onePerSlot(games),
        records: list(data.records, readRecord, 100_000),
      },
    };
  } catch {
    return { ok: false, error: 'invalid' };
  }
}
