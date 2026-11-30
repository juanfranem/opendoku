/** A single short, non-blocking message (announced to screen readers by the Toast component). */
export const toast = $state<{ message: string; id: number }>({ message: '', id: 0 });

let timer: ReturnType<typeof setTimeout> | undefined;

export function showToast(message: string, durationMs = 3500): void {
  clearTimeout(timer);
  toast.message = message;
  toast.id++;
  timer = setTimeout(() => (toast.message = ''), durationMs);
}

/** For low-priority information: never replaces a message the player may still be reading. */
export function showToastIfIdle(message: string): void {
  if (!toast.message) showToast(message);
}
