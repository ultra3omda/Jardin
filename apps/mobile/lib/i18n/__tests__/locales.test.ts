import ar from '../locales/ar.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';

type Texts = { [key: string]: string | Texts };

/** `auth.email` → the variables and the tags its text contains. */
function describeTexts(texts: Texts, prefix = ''): Record<string, string[]> {
  return Object.entries(texts).reduce<Record<string, string[]>>((all, [key, value]) => {
    const path = `${prefix}${key}`;
    return typeof value === 'string'
      ? { ...all, [path]: (value.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).sort() }
      : { ...all, ...describeTexts(value, `${path}.`) };
  }, {});
}

describe('the texts of the app', () => {
  it.each([
    ['en', en],
    ['es', es],
    ['ar', ar],
  ])('are all there in %s, with the same variables as in French', (_, texts) => {
    expect(describeTexts(texts)).toEqual(describeTexts(fr));
  });
});
