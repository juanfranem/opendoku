import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Variant } from '../domain/board';
import type { Difficulty } from '../domain/difficulty';
import type { GameState, ValidationMode } from '../domain/game';
import type { Puzzle } from '../domain/generator';
import type { GameRecord } from '../domain/records';

export type { GameRecord };

export const THEMES = ['system', 'light', 'dark'] as const;
export const LOCALE_PREFERENCES = ['system', 'en', 'es', 'fr', 'pt', 'it', 'de'] as const;
export const ACCENTS = ['violet', 'blue', 'green', 'pink'] as const;
export const BOARD_SIZES = ['small', 'normal', 'large'] as const;
export const NUMBER_SIZES = ['normal', 'large'] as const;
export const BOARD_STYLES = ['classic', 'soft'] as const;
export const MISTAKE_LIMITS = [null, 5, 3, 1] as const;
export const HINT_LIMITS = [null, 5, 3, 1, 0] as const;
/** Cell first: select a cell, then a digit. Number first: pick a digit, then tap cells. */
export const INPUT_MODES = ['cell', 'digit'] as const;
/** grid: notes in a 3 × 3 grid; cornerCentre: corner and centre notes (D-026). */
export const NOTE_STYLES = ['grid', 'cornerCentre'] as const;
/** direct: a hint places the digit at once. steps: where to look, then the cell, then the digit. */
export const HINT_STYLES = ['direct', 'steps'] as const;

export type ThemePreference = (typeof THEMES)[number];
export type LocalePreference = (typeof LOCALE_PREFERENCES)[number];
export type Accent = (typeof ACCENTS)[number];
export type BoardSize = (typeof BOARD_SIZES)[number];
export type NumberSize = (typeof NUMBER_SIZES)[number];
export type BoardStyle = (typeof BOARD_STYLES)[number];
export type InputMode = (typeof INPUT_MODES)[number];
export type NoteStyle = (typeof NOTE_STYLES)[number];
export type HintStyle = (typeof HINT_STYLES)[number];

export interface Settings {
  theme: ThemePreference;
  locale: LocalePreference;
  accent: Accent;
  boardSize: BoardSize;
  boardStyle: BoardStyle;
  /** Mistakes that end a game; null = unlimited, 1 = no mistakes allowed. */
  mistakeLimit: (typeof MISTAKE_LIMITS)[number];
  /** Hints per game; null = unlimited. */
  hintLimit: (typeof HINT_LIMITS)[number];
  highlightPeers: boolean;
  highlightSameNumber: boolean;
  autoRemoveNotes: boolean;
  validation: ValidationMode;
  confirmErase: boolean;
  confirmHint: boolean;
  inputMode: InputMode;
  noteStyle: NoteStyle;
  hintStyle: HintStyle;
  /** Shows the Colour action (colour marks for following chains). */
  cellColors: boolean;
  /** Shows the elapsed time while playing; it is always measured and recorded. */
  showTimer: boolean;
  /** Keeps the screen from turning off while a game is being played (where supported). */
  keepAwake: boolean;
  /** Variant of new games and entered puzzles (D-019). */
  variant: Variant;
  /** Master sound switch; the three sound options below only apply while it is on. */
  sound: boolean;
  soundInput: boolean;
  soundError: boolean;
  soundSuccess: boolean;
  vibrateTap: boolean;
  vibrateError: boolean;
  numberSize: NumberSize;
  highContrast: boolean;
  /** Reduce motion in the app, in addition to the system setting (always respected). */
  reduceMotion: boolean;
  largerTargets: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  locale: 'system',
  accent: 'violet',
  boardSize: 'normal',
  boardStyle: 'classic',
  mistakeLimit: 3,
  hintLimit: 3,
  highlightPeers: true,
  highlightSameNumber: true,
  autoRemoveNotes: true,
  validation: 'immediate',
  confirmErase: false,
  confirmHint: false,
  inputMode: 'cell',
  noteStyle: 'grid',
  hintStyle: 'direct',
  cellColors: false,
  showTimer: true,
  keepAwake: true,
  variant: 'classic',
  sound: false,
  soundInput: true,
  soundError: true,
  soundSuccess: true,
  vibrateTap: false,
  vibrateError: true,
  numberSize: 'normal',
  highContrast: false,
  reduceMotion: false,
  largerTargets: false,
};

interface OpendokuSchema extends DBSchema {
  settings: { key: 'settings'; value: Settings };
  /** Unfinished games keyed by slot (D-021); the key was `'current'` for the single game before. */
  currentGame: { key: string; value: GameState };
  records: { key: string; value: GameRecord; indexes: { byDifficulty: Difficulty } };
  /** Pre-generated puzzles per difficulty, oldest first (a single puzzle in stores from before v0.22). */
  puzzleCache: { key: Difficulty; value: Puzzle[] | Puzzle };
  meta: { key: string; value: unknown };
}

export type OpendokuDB = IDBPDatabase<OpendokuSchema>;

export const DB_NAME = 'opendoku';
export const DB_VERSION = 1;

let dbPromise: Promise<OpendokuDB> | null = null;

export function getDb(): Promise<OpendokuDB> {
  dbPromise ??= openDB<OpendokuSchema>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      // Each block migrates from one version to the next; never edit a released block.
      if (oldVersion < 1) {
        db.createObjectStore('settings');
        db.createObjectStore('currentGame');
        const records = db.createObjectStore('records', { keyPath: 'id' });
        records.createIndex('byDifficulty', 'difficulty');
        db.createObjectStore('puzzleCache');
        db.createObjectStore('meta');
      }
    },
  });
  return dbPromise;
}
