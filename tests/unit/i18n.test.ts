import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/locales/en';
import {
  DEFAULT_LOCALE,
  LOCALES,
  detectLocale,
  interpolate,
  translate,
} from '../../src/i18n/translate';

describe('detectLocale', () => {
  it('matches a region-specific tag to its base language', () => {
    expect(detectLocale(['es-ES', 'en-US'])).toBe('es');
  });

  it('uses the first supported language in preference order', () => {
    expect(detectLocale(['ja-JP', 'en-GB', 'es'])).toBe('en');
    expect(detectLocale(['pt-BR', 'en'])).toBe('pt');
  });

  it('falls back to the default locale', () => {
    expect(detectLocale(['ja-JP'])).toBe(DEFAULT_LOCALE);
    expect(detectLocale([])).toBe(DEFAULT_LOCALE);
  });
});

describe('translate', () => {
  it('returns the message for the locale', () => {
    expect(translate('es', 'home.play')).toBe('Jugar');
    expect(translate('en', 'home.play')).toBe('Play');
    expect(translate('de', 'home.play')).not.toBe('Play');
  });
});

describe('interpolate', () => {
  it('replaces known placeholders and keeps unknown ones', () => {
    expect(interpolate('{time} · {mistakes} · {x}', { time: '12:34', mistakes: 0 })).toBe(
      '12:34 · 0 · {x}',
    );
  });

  it('returns the message unchanged without params', () => {
    expect(interpolate('Hello {name}')).toBe('Hello {name}');
  });
});

describe('locales', () => {
  it('provide a non-empty value for every key', () => {
    for (const messages of Object.values(LOCALES)) {
      for (const key of Object.keys(en) as (keyof typeof en)[]) {
        expect(messages[key].trim(), key).not.toBe('');
      }
    }
  });
});
