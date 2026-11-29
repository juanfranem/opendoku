import { getMeta, setMeta } from './repositories';

const KEY = 'persistRequested';
let checked = false;

/**
 * Asks the browser not to evict our data. Called once, after the first move of
 * the first game (browsers are more likely to grant it after user engagement).
 */
export async function requestPersistentStorageOnce(): Promise<void> {
  if (checked) return;
  checked = true;
  if (!navigator.storage?.persist || (await getMeta<boolean>(KEY))) return;
  await setMeta(KEY, true);
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    // Not critical: backups remain available.
  }
}
