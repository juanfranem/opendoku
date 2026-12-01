/** Whether the browser can keep the screen on (Screen Wake Lock API). */
export const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

let sentinel: WakeLockSentinel | null = null;
/** What the game wants right now; requests resolve late, so they check it again. */
let wanted = false;

/**
 * Keeps the screen on while `on` is true. The browser drops the lock whenever the page is
 * hidden; the game pauses then, and resuming asks again, so no re-acquire logic is needed.
 */
export function keepScreenOn(on: boolean): void {
  wanted = on;
  if (!wakeLockSupported) return;
  if (!on) {
    void sentinel?.release();
    sentinel = null;
    return;
  }
  if (sentinel && !sentinel.released) return;
  navigator.wakeLock.request('screen').then(
    (lock) => {
      if (wanted && (!sentinel || sentinel.released)) sentinel = lock;
      else void lock.release();
    },
    // Refused (low battery, page not visible…): the game works the same without it.
    () => {},
  );
}
