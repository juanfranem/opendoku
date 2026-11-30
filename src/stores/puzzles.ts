import type { Variant } from '../domain/board';
import { DIFFICULTIES, type Difficulty } from '../domain/difficulty';
import type { Puzzle } from '../domain/generator';
import { cachePuzzle, hasCachedPuzzle, takeCachedPuzzle } from '../storage/repositories';
import { generateInWorker } from '../workers/generator-client';

const randomSeed = (): string => crypto.randomUUID();
const refilling = new Set<Difficulty>();

/** Generates and stores the next puzzle for a difficulty, unless one is already cached or on its way. */
async function refill(difficulty: Difficulty): Promise<void> {
  if (refilling.has(difficulty)) return;
  refilling.add(difficulty);
  try {
    if (!(await hasCachedPuzzle(difficulty))) {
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

/** Pre-generates one puzzle per difficulty in the background, easiest first. */
export async function prefillAll(): Promise<void> {
  for (const difficulty of DIFFICULTIES) await refill(difficulty);
}
