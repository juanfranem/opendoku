import { playSound, vibrate, type FeedbackEvent } from '../feedback/feedback';
import { settings } from './settings.svelte';

/** Plays the sound and vibration that settings enable for a game event. */
export function feedback(event: FeedbackEvent): void {
  const sound = {
    input: settings.soundInput,
    error: settings.soundError,
    success: settings.soundSuccess,
  }[event];
  if (settings.sound && sound) playSound(event);

  const vibration = {
    input: settings.vibrateTap,
    error: settings.vibrateError,
    success: settings.vibrateTap,
  }[event];
  if (vibration) vibrate(event);
}
