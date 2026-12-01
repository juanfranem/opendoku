import { expect, type Page } from '@playwright/test';

interface StoredGame {
  values: number[];
  puzzle: { givens: number[]; solution: number[] };
  rules: { validation: string };
  source: { kind: string; date?: string };
}

/** Reads the saved game straight from IndexedDB (what the app would restore). */
export async function readSavedGame(page: Page): Promise<StoredGame | null> {
  return page.evaluate(
    () =>
      new Promise<StoredGame | null>((resolve, reject) => {
        const open = indexedDB.open('opendoku');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result
            .transaction('currentGame')
            .objectStore('currentGame')
            .get('current');
          request.onsuccess = () => resolve((request.result as StoredGame | undefined) ?? null);
          request.onerror = () => reject(request.error);
        };
      }),
  );
}

export async function waitForSavedGame(page: Page): Promise<StoredGame> {
  await expect.poll(() => readSavedGame(page), { timeout: 15_000 }).not.toBeNull();
  return (await readSavedGame(page))!;
}

export const cell = (page: Page, index: number) => page.locator(`[data-cell="${index}"]`);

/** Starts a new game of the given difficulty (English UI) and waits for the board. */
export async function startGame(page: Page, difficulty = 'Novice'): Promise<StoredGame> {
  await page.goto('/');
  await page.getByRole('button', { name: /^(Play|New game)$/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${difficulty}`) }).click();
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible({ timeout: 15_000 });
  return waitForSavedGame(page);
}

export const emptyCells = (game: StoredGame): number[] =>
  game.puzzle.givens.flatMap((v, i) => (v === 0 ? [i] : []));

/** Reads one entry of an app IndexedDB store. */
export async function readStored(page: Page, store: string, key: string): Promise<unknown> {
  return page.evaluate(
    ([name, entry]) =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open('opendoku');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result.transaction(name!).objectStore(name!).get(entry!);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        };
      }),
    [store, key],
  );
}

/** Reads a value from the app's `meta` store (flags such as tips seen). */
export const readMeta = (page: Page, key: string): Promise<unknown> =>
  readStored(page, 'meta', key);

/** Writes one entry of an app IndexedDB store. */
export async function writeStored(page: Page, store: string, key: string, value: unknown) {
  await page.evaluate(
    ([name, entry, data]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('opendoku');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(name as string, 'readwrite');
          tx.objectStore(name as string).put(data, entry as string);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    [store, key, value],
  );
}
