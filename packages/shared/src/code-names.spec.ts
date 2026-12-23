import { afterEach, describe, expect, it, vi } from 'vitest';

import { USUAL_COUNTRIES, USUAL_LANGUAGES, countryName, languageName } from './code-names';

afterEach(() => vi.unstubAllGlobals());

/** The JavaScript engine of the phone app does not name countries and languages. */
function onAPhone() {
  vi.stubGlobal('Intl', { ...Intl, DisplayNames: undefined });
}

describe('the names of countries and languages', () => {
  it('are French', () => {
    expect(countryName('TN')).toBe('Tunisie');
    expect(languageName('ar')).toBe('arabe');
  });

  it('exist for a code that schools are not offered', () => {
    expect(countryName('SN')).toBe('Sénégal');
    expect(languageName('tr')).toBe('turc');
  });

  it('are the code itself when nobody knows it', () => {
    expect(countryName('ZZZZ')).toBe('ZZZZ');
    expect(languageName('?')).toBe('?');
  });

  it('are known on a phone for all the codes that schools are offered', () => {
    const names = [...USUAL_COUNTRIES.map(countryName), ...USUAL_LANGUAGES.map(languageName)];
    onAPhone();

    expect([...USUAL_COUNTRIES.map(countryName), ...USUAL_LANGUAGES.map(languageName)]).toEqual(
      names,
    );
    expect(names).not.toContain('TN');
    expect(countryName('SN')).toBe('SN');
  });

  it('are those of the engine, which the site showed so far', () => {
    const regions = new Intl.DisplayNames('fr', { type: 'region' });
    const languages = new Intl.DisplayNames('fr', { type: 'language' });

    for (const code of USUAL_COUNTRIES) expect(countryName(code)).toBe(regions.of(code));
    for (const code of USUAL_LANGUAGES) expect(languageName(code)).toBe(languages.of(code));
  });
});
