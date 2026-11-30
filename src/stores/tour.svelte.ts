/**
 * Guided first game: a few tips shown one at a time to new players only
 * (no finished game yet, tips not finished or skipped before).
 */
import { allRecords, getMeta, setMeta } from '../storage/repositories';

export const TOUR_STEPS = ['cell', 'notes', 'hint', 'undo'] as const;
export type TourStep = (typeof TOUR_STEPS)[number];

const DONE_KEY = 'tourDone';

export const tour = $state<{ step: TourStep | null }>({ step: null });

let checked = false;

/** Starts the tips when this is a new player's first game (checked once per session). */
export async function startTourIfNew(): Promise<void> {
  if (checked) return;
  checked = true;
  if (await getMeta<boolean>(DONE_KEY)) return;
  // Players who already finished games know the basics; never show them the tips.
  if ((await allRecords()).length > 0) {
    await setMeta(DONE_KEY, true);
    return;
  }
  tour.step = TOUR_STEPS[0];
}

export function nextTip(): void {
  const index = tour.step === null ? -1 : TOUR_STEPS.indexOf(tour.step);
  const next = TOUR_STEPS[index + 1];
  if (next) tour.step = next;
  else void endTour();
}

/** Finishing or skipping the tips: they never show again on this device. */
export async function endTour(): Promise<void> {
  tour.step = null;
  await setMeta(DONE_KEY, true);
}
