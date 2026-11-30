import type { MessageKey } from './locales/en';
import { detectLocale, translate, type Locale, type Params } from './translate';

export { LOCALES, type Locale } from './translate';
export type { MessageKey } from './locales/en';

const deviceLocale = (): Locale =>
  detectLocale(typeof navigator === 'undefined' ? [] : navigator.languages);

const state = $state<{ locale: Locale }>({ locale: deviceLocale() });

function applyToDocument(locale: Locale): void {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

applyToDocument(state.locale);

export function getLocale(): Locale {
  return state.locale;
}

/** Applies a saved preference; 'system' follows the device language. */
export function setLocalePreference(preference: Locale | 'system'): void {
  state.locale = preference === 'system' ? deviceLocale() : preference;
  applyToDocument(state.locale);
}

/** Reactive translation: components re-render when the locale changes. */
export function t(key: MessageKey, params?: Params): string {
  return translate(state.locale, key, params);
}

// Distributes over the key union: 'share.mistakes.other' → 'share.mistakes'.
type BaseOf<K> = K extends `${infer B}.other` ? B : never;
type CountBase = BaseOf<MessageKey>;

/** Picks the `.one`/`.other` form for `count` using the locale's plural rules. */
export function tCount(base: CountBase, count: number, params?: Params): string {
  const form = new Intl.PluralRules(state.locale).select(count) === 'one' ? 'one' : 'other';
  return t(`${base}.${form}` as MessageKey, { ...params, count });
}
