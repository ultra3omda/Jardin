import ar from '../locales/ar';
import en from '../locales/en';
import es from '../locales/es';
import fr from '../locales/fr';

type Texts = { [key: string]: string | Texts };

/** How each language spells the forms of a text that counts: one pupil, two pupils… */
const PLURAL_FORMS = /_(plural|\d)$/;

/** French alone writes « d'Amine » where the others write the name (`whose`). */
const inEveryLanguage = (part: string) => (part === '{{ofName}}' ? '{{name}}' : part);

/** `auth.email` → the variables and the tags its text contains, whatever the number of its forms. */
function describeTexts(texts: Texts, prefix = ''): Record<string, string[]> {
  return Object.entries(texts).reduce<Record<string, string[]>>((all, [key, value]) => {
    const path = `${prefix}${key.replace(PLURAL_FORMS, '')}`;
    if (typeof value !== 'string') return { ...all, ...describeTexts(value, `${path}.`) };
    const found = (value.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).map(inEveryLanguage);
    // A form may do without the number: « un élève ».
    const variables = new Set([...(all[path] ?? []), ...found]);
    return { ...all, [path]: [...variables].sort() };
  }, {});
}

/** The forms each language must have, for every text that counts. */
function formsOf(texts: Texts, prefix = ''): Record<string, string[]> {
  return Object.entries(texts).reduce<Record<string, string[]>>((all, [key, value]) => {
    if (typeof value !== 'string') return { ...all, ...formsOf(value, `${prefix}${key}.`) };
    const path = `${prefix}${key.replace(PLURAL_FORMS, '')}`;
    return { ...all, [path]: [...(all[path] ?? []), PLURAL_FORMS.exec(key)?.[1] ?? 'one'].sort() };
  }, {});
}

/** `auth.logo` → « Logo {{ofName}} ». */
const sentencesOf = (texts: Texts, prefix = ''): [path: string, text: string][] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value]]
      : sentencesOf(value, `${prefix}${key}.`),
  );

/** Numbers joined by a dash that nothing holds together: read among Arabic letters, they turn round. */
const TURNED_ROUND = /(^|[^\u2068\d-])\d+(-\d+)+/;

/** The texts that count, with the forms they have. */
const counted = (texts: Texts): [path: string, forms: string][] =>
  Object.entries(formsOf(texts))
    .map(([path, forms]): [string, string] => [path, forms.join()])
    .filter(([, forms]) => forms !== 'one')
    .sort();

describe('the texts of the app', () => {
  it.each([
    ['en', en],
    ['es', es],
    ['ar', ar],
  ])('are all there in %s, with the same variables as in French', (_, texts) => {
    expect(describeTexts(texts)).toEqual(describeTexts(fr));
  });

  it("say « d'Amine », and not « de Amine »: write {{ofName}}, and give `whose(name)`", () => {
    const wrong = sentencesOf(fr).filter(([, text]) =>
      /\bde \{\{(name|names|title|class)\}\}/.test(text),
    );
    expect(wrong).toEqual([]);
  });

  it('show in Arabic a date as it has to be typed: 2026-10-15, and not 15-10-2026', () => {
    expect(sentencesOf(ar).filter(([, text]) => TURNED_ROUND.test(text))).toEqual([]);
  });

  it.each([
    ['fr', fr, 'one,plural'],
    ['en', en, 'one,plural'],
    ['es', es, 'one,plural'],
    ['ar', ar, '0,1,2,3,4,5'],
  ])('have every form of a number in %s', (_, texts, forms) => {
    expect(counted(texts)).toEqual(counted(fr).map(([path]) => [path, forms]));
  });
});
