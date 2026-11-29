import type { MessageKey } from './locales/en';
import { detectLocale, translate, type Locale, type Params } from './translate';

export { LOCALES, type Locale } from './translate';
export type { MessageKey } from './locales/en';

const state = $state<{ locale: Locale }>({
  locale: detectLocale(typeof navigator === 'undefined' ? [] : navigator.languages),
});

function applyToDocument(locale: Locale): void {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

applyToDocument(state.locale);

export function getLocale(): Locale {
  return state.locale;
}

export function setLocale(locale: Locale): void {
  state.locale = locale;
  applyToDocument(locale);
}

/** Reactive translation: components re-render when the locale changes. */
export function t(key: MessageKey, params?: Params): string {
  return translate(state.locale, key, params);
}
