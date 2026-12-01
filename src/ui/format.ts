/** Formats elapsed time as m:ss, or h:mm:ss after an hour. */
export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/**
 * Upper-cases only the first letter, for a date shown on its own ("martes, 1 de diciembre"
 * → "Martes, 1 de diciembre"). CSS `capitalize` would turn every word, "De" included.
 */
export function capitalizeFirst(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
