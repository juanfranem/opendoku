import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Difficulty } from '../domain/difficulty';
import type { GameSource, GameState } from '../domain/game';
import type { Puzzle } from '../domain/generator';

export type ThemePreference = 'system' | 'light' | 'dark';
export type LocalePreference = 'system' | 'en' | 'es';

export interface Settings {
  theme: ThemePreference;
  locale: LocalePreference;
  /** Mistakes that end a game; null = unlimited, 1 = no mistakes allowed. */
  mistakeLimit: number | null;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  locale: 'system',
  mistakeLimit: 3,
};

/** One finished game (won or lost), kept for results and statistics. */
export interface GameRecord {
  id: string;
  difficulty: Difficulty;
  result: 'won' | 'lost';
  elapsedMs: number;
  mistakes: number;
  hintsUsed: number;
  source: GameSource;
  finishedAt: string;
}

interface OpendokuSchema extends DBSchema {
  settings: { key: 'settings'; value: Settings };
  currentGame: { key: 'current'; value: GameState };
  records: { key: string; value: GameRecord; indexes: { byDifficulty: Difficulty } };
  puzzleCache: { key: Difficulty; value: Puzzle };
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
