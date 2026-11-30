import { en, type MessageKey, type Messages } from './locales/en';
import { de } from './locales/de';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { it } from './locales/it';
import { pt } from './locales/pt';

export const LOCALES = { en, es, fr, pt, it, de } satisfies Record<string, Messages>;
export type Locale = keyof typeof LOCALES;
export const DEFAULT_LOCALE: Locale = 'en';

export type Params = Record<string, string | number>;

function isLocale(value: string): value is Locale {
  return Object.hasOwn(LOCALES, value);
}

/** Picks the first supported locale from a preference list such as `navigator.languages`. */
export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0] ?? '';
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

/** Replaces `{name}` placeholders with `params`; unknown placeholders are left as-is. */
export function interpolate(message: string, params?: Params): string {
  if (!params) return message;
  return message.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

/** Returns the message for `key` in `locale` with `params` interpolated. */
export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  return interpolate(LOCALES[locale][key], params);
}
