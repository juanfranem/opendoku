import { describe, expect, it } from 'vitest';
import { capitalizeFirst } from '../../src/ui/format';

describe('capitalizeFirst', () => {
  it('upper-cases only the first letter of a date', () => {
    expect(capitalizeFirst('martes, 1 de diciembre', 'es')).toBe('Martes, 1 de diciembre');
    expect(capitalizeFirst('diciembre de 2026', 'es')).toBe('Diciembre de 2026');
  });

  it('leaves text that already starts upper-cased, and empty text, as it is', () => {
    expect(capitalizeFirst('Tuesday, December 1', 'en')).toBe('Tuesday, December 1');
    expect(capitalizeFirst('', 'en')).toBe('');
  });
});
