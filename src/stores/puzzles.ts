import type { Variant } from '../domain/board';
import { DIFFICULTIES, type Difficulty } from '../domain/difficulty';
import type { Puzzle } from '../domain/generator';
import { cachePuzzle, cachedPuzzleCount, takeCachedPuzzle } from '../storage/repositories';
import { generateInWorker } from '../workers/generator-client';

const randomSeed = (): string => crypto.randomUUID();
const refilling = new Set<Difficulty>();

/** Puzzles kept ready per difficulty, so several games in a row start instantly on slow phones. */
export const PREGENERATED = 3;

/** Generates puzzles for a difficulty until `upTo` are stored, unless that difficulty is already being filled. */
async function refill(difficulty: Difficulty, upTo = PREGENERATED): Promise<void> {
  if (refilling.has(difficulty)) return;
  refilling.add(difficulty);
  try {
    while ((await cachedPuzzleCount(difficulty)) < upTo) {
      await cachePuzzle(await generateInWorker(difficulty, randomSeed()));
    }
  } catch (error) {
    console.warn('Could not pre-generate a puzzle', error);
  } finally {
    refilling.delete(difficulty);
  }
}

/**
 * Returns a puzzle instantly when one was pre-generated, otherwise generates it
 * now. Only classic puzzles are pre-generated.
 */
export async function takePuzzle(
  difficulty: Difficulty,
  variant: Variant = 'classic',
): Promise<Puzzle> {
  if (variant !== 'classic') return generateInWorker(difficulty, randomSeed(), variant);
  const cached = await takeCachedPuzzle(difficulty);
  const puzzle = cached ?? (await generateInWorker(difficulty, randomSeed()));
  void refill(difficulty);
  return puzzle;
}

/** Pre-generates puzzles in the background: one per difficulty first (easiest first), then the rest. */
export async function prefillAll(): Promise<void> {
  for (const difficulty of DIFFICULTIES) await refill(difficulty, 1);
  for (const difficulty of DIFFICULTIES) await refill(difficulty);
}
