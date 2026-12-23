import { afterEach, describe, expect, it, vi } from 'vitest';

import { SUPPORTED_LOCALES } from './index';
import { USUAL_COUNTRIES, USUAL_LANGUAGES, countryName, languageName } from './code-names';

afterEach(() => vi.unstubAllGlobals());

/** The JavaScript engine of the phone app does not name countries and languages. */
function onAPhone() {
  vi.stubGlobal('Intl', { ...Intl, DisplayNames: undefined });
}

describe('the names of countries and languages', () => {
  it('are French unless another language is asked for', () => {
    expect(countryName('TN')).toBe('Tunisie');
    expect(languageName('ar')).toBe('arabe');
  });

  it('follow the language of the reader', () => {
    expect(countryName('TN', 'en')).toBe('Tunisia');
    expect(countryName('DZ', 'es')).toBe('Argelia');
    expect(countryName('TN', 'ar')).toBe('تونس');
    expect(languageName('fr', 'ar')).toBe('الفرنسية');
  });

  it('exist for a code that schools are not offered', () => {
    expect(countryName('SN')).toBe('Sénégal');
    expect(languageName('tr')).toBe('turc');
    expect(languageName('tr', 'en')).toBe('Turkish');
  });

  it('are the code itself when nobody knows it', () => {
    expect(countryName('ZZZZ')).toBe('ZZZZ');
    expect(languageName('?')).toBe('?');
  });

  describe.each(SUPPORTED_LOCALES)('in %s', (locale) => {
    const usualNames = () => [
      ...USUAL_COUNTRIES.map((code) => countryName(code, locale)),
      ...USUAL_LANGUAGES.map((code) => languageName(code, locale)),
    ];

    it('are known on a phone for all the codes that schools are offered', () => {
      const names = usualNames();
      onAPhone();

      expect(usualNames()).toEqual(names);
      expect(names.filter((name) => /^[A-Za-z]{2}$/.test(name))).toEqual([]);
      expect(countryName('SN', locale)).toBe('SN');
    });

    it('are those of the engine, so that a phone and the site say the same', () => {
      const regions = new Intl.DisplayNames(locale, { type: 'region' });
      const languages = new Intl.DisplayNames(locale, { type: 'language' });

      expect(usualNames()).toEqual([
        ...USUAL_COUNTRIES.map((code) => regions.of(code)),
        ...USUAL_LANGUAGES.map((code) => languages.of(code)),
      ]);
    });
  });
});
