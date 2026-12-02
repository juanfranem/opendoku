import type { Difficulty } from '../domain/difficulty';
import { DEFAULT_RULES, slotOf, type GameState } from '../domain/game';
import { GENERATOR_VERSION, type Puzzle } from '../domain/generator';
import type { BackupData } from './backup';
import { DEFAULT_SETTINGS, getDb, type GameRecord, type Settings } from './db';

export async function loadSettings(): Promise<Settings> {
  const stored = await (await getDb()).get('settings', 'settings');
  // Merge so settings added in later versions get their defaults.
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await (await getDb()).put('settings', settings, 'settings');
}

/** Key of the single saved game before games were saved one per slot (D-021). */
const LEGACY_KEY = 'current';

/** Fields added in later versions take their defaults (games saved earlier used them). */
const upgradeGame = (game: GameState): GameState => ({
  ...game,
  rules: { ...DEFAULT_RULES, ...game.rules },
  colors: game.colors ?? new Array<number>(game.values.length).fill(0),
  corners: game.corners ?? new Array<number>(game.values.length).fill(0),
  bookmark: game.bookmark ?? null,
  hintTechniques: game.hintTechniques ?? [],
});

/** Every unfinished game, one per slot. A game saved by an older version moves to its slot. */
export async function loadSavedGames(): Promise<GameState[]> {
  const tx = (await getDb()).transaction('currentGame', 'readwrite');
  const legacy = await tx.store.get(LEGACY_KEY);
  if (legacy) {
    await tx.store.put(legacy, slotOf(legacy));
    await tx.store.delete(LEGACY_KEY);
  }
  const games = await tx.store.getAll();
  await tx.done;
  return games.map(upgradeGame);
}

export async function saveGame(game: GameState): Promise<void> {
  await (await getDb()).put('currentGame', game, slotOf(game));
}

export async function deleteSavedGame(slot: string): Promise<void> {
  await (await getDb()).delete('currentGame', slot);
}

export async function addRecord(record: GameRecord): Promise<void> {
  await (await getDb()).put('records', record);
}

export async function recordsFor(difficulty: Difficulty): Promise<GameRecord[]> {
  return (await getDb()).getAllFromIndex('records', 'byDifficulty', difficulty);
}

export async function allRecords(): Promise<GameRecord[]> {
  return (await getDb()).getAll('records');
}

export async function deleteAllRecords(): Promise<void> {
  await (await getDb()).clear('records');
}

/** Cached puzzles for a difficulty that this generator version made (older ones are dropped). */
const usable = (cached: Puzzle[] | Puzzle | undefined): Puzzle[] =>
  (Array.isArray(cached) ? cached : cached ? [cached] : []).filter(
    (p) => p.generatorVersion === GENERATOR_VERSION,
  );

/** Removes and returns the oldest cached puzzle for a difficulty, if any. */
export async function takeCachedPuzzle(difficulty: Difficulty): Promise<Puzzle | null> {
  const tx = (await getDb()).transaction('puzzleCache', 'readwrite');
  const [first = null, ...rest] = usable(await tx.store.get(difficulty));
  if (rest.length > 0) await tx.store.put(rest, difficulty);
  else await tx.store.delete(difficulty);
  await tx.done;
  return first;
}

export async function cachedPuzzleCount(difficulty: Difficulty): Promise<number> {
  return usable(await (await getDb()).get('puzzleCache', difficulty)).length;
}

/** Adds a puzzle to the end of its difficulty's cache. */
export async function cachePuzzle(puzzle: Puzzle): Promise<void> {
  const tx = (await getDb()).transaction('puzzleCache', 'readwrite');
  const cached = usable(await tx.store.get(puzzle.difficulty));
  await tx.store.put([...cached, puzzle], puzzle.difficulty);
  await tx.done;
}

/** Everything a backup contains (the puzzle cache is regenerated, not exported). */
export async function exportData(): Promise<BackupData> {
  const db = await getDb();
  return {
    settings: await loadSettings(),
    savedGames: await db.getAll('currentGame'),
    records: await db.getAll('records'),
  };
}

/** Replaces all user data in one transaction: either everything is imported or nothing changes. */
export async function replaceAllData(data: BackupData): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['settings', 'currentGame', 'records'], 'readwrite');
  await Promise.all([
    tx.objectStore('settings').put(data.settings, 'settings'),
    tx.objectStore('currentGame').clear(),
    tx.objectStore('records').clear(),
  ]);
  await Promise.all([
    ...data.savedGames.map((game) => tx.objectStore('currentGame').put(game, slotOf(game))),
    ...data.records.map((record) => tx.objectStore('records').put(record)),
  ]);
  await tx.done;
}

/** Deletes saved games, records and settings. */
export async function deleteAllData(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['settings', 'currentGame', 'records'], 'readwrite');
  await Promise.all([
    tx.objectStore('settings').clear(),
    tx.objectStore('currentGame').clear(),
    tx.objectStore('records').clear(),
  ]);
  await tx.done;
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await (await getDb()).get('meta', key)) as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await (await getDb()).put('meta', value, key);
}
