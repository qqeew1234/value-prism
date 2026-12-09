import { describe, expect, it } from 'vitest';
import { DICTIONARY } from '@/client/lib/i18n';

describe('i18n dictionary parity', () => {
  it('keeps EN and KO key sets identical', () => {
    const enKeys = Object.keys(DICTIONARY.en).sort();
    const koKeys = Object.keys(DICTIONARY.ko).sort();
    expect(koKeys).toEqual(enKeys);
  });

  it('has no empty translations', () => {
    for (const [locale, dict] of Object.entries(DICTIONARY)) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), `${locale}.${key} is empty`).not.toBe('');
      }
    }
  });
});
