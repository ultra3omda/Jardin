/** Every language says what French says, with its own words and its own way of counting. */
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

const MESSAGES: Record<Locale, object> = { fr, en, es, ar };
const TRANSLATIONS: Locale[] = ['en', 'es', 'ar'];

/** The forms a number asks for: `zero` is what Arabic says of nothing at all. */
const FORMS: Record<Locale, string> = {
  fr: 'one,other',
  en: 'one,other',
  es: 'one,other',
  ar: 'zero,one,two,few,many,other',
};

/** Written in the language of the other readers of the page. */
const IN_ANOTHER_LANGUAGE = ['landing.hero.taglineElsewhere'];

type Entry = [path: string, text: string];

function textsOf(value: unknown, path = ''): Entry[] {
  if (typeof value !== 'object' || value === null) return [[path, String(value)]];
  return Object.entries(value).flatMap(([key, child]) =>
    textsOf(child, path ? `${path}.${key}` : key),
  );
}

const TWO_SCHOOLS = '{schoolType, select, kindergarten {';

/** A text with words of its own for a kindergarten (`useSchoolTexts`) counts as two. */
function sayingsOf(texts: object): Entry[] {
  return textsOf(texts).flatMap(([path, text]): Entry[] => {
    if (!text.startsWith(TWO_SCHOOLS)) return [[path, text]];
    let [end, depth] = [TWO_SCHOOLS.length, 1];
    for (; depth > 0; end += 1) depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0;
    return [
      [`${path} (kindergarten)`, text.slice(TWO_SCHOOLS.length, end - 1)],
      [`${path} (school)`, text.slice(end + ' other {'.length, -2)],
    ];
  });
}

const variablesOf = (text: string) =>
  [...new Set([...text.matchAll(/\{(\w+)[},]/g)].map(([, name]) => name))].sort();
/** French alone writes « d'Amine » where the others write the name (`whose`). */
const inEveryLanguage = (variable: string) => (variable === 'ofName' ? 'name' : variable);
const tagsOf = (text: string) => [...new Set(text.match(/<\/?\w+>/g) ?? [])].sort();
const formsOf = (text: string) =>
  text.includes(', plural,')
    ? [...text.matchAll(/\b(zero|one|two|few|many|other) \{/g)].map(([, form]) => form).join()
    : 'none';

/** Numbers joined by a dash that nothing holds together: read among Arabic letters, they turn round. */
const TURNED_ROUND = /(^|[^\u2068\d-])\d+(-\d+)+/;

/** More than one word: a single one may be the same in two languages, as « menu » is. */
const isSentence = (text: string) =>
  text
    .replace(/\{\w+, plural,/g, '')
    .split(/\b(?:zero|one|two|few|many|other) \{/)
    .some((form) => (form.replace(/\{\w+\}/g, '').match(/\p{L}{2,}/gu) ?? []).length > 1);

/** What the words of a text must carry along, whatever the language. */
const describeTexts = (texts: object, read: (text: string) => unknown) =>
  Object.fromEntries(sayingsOf(texts).map(([path, text]) => [path, read(text)]));

describe('the texts of the site', () => {
  it('show in Arabic a year as it has to be typed: 2026-2027, and not 2027-2026', () => {
    expect(textsOf(ar).filter(([, text]) => TURNED_ROUND.test(text))).toEqual([]);
  });

  it.each(TRANSLATIONS)('are all there in %s, with the variables and tags of French', (locale) => {
    const parts = (text: string) => [...variablesOf(text).map(inEveryLanguage), ...tagsOf(text)];
    expect(describeTexts(MESSAGES[locale], parts)).toEqual(describeTexts(fr, parts));
  });

  it.each(TRANSLATIONS)('count the way %s does', (locale) => {
    const expected = describeTexts(fr, (text) =>
      formsOf(text) === 'none' ? 'none' : FORMS[locale],
    );
    expect(describeTexts(MESSAGES[locale], formsOf)).toEqual(expected);
  });

  it('have both forms of a number in French', () => {
    const forms = new Set(sayingsOf(fr).map(([, text]) => formsOf(text)));
    expect([...forms].filter((form) => form !== 'none' && form !== FORMS.fr)).toEqual([]);
  });

  it("say « d'Amine », and not « de Amine »: write {ofName}, and give `whose(name)`", () => {
    const wrong = textsOf(fr).filter(([, text]) =>
      /\bde \{(name|names|title|className)\}/.test(text),
    );
    expect(wrong).toEqual([]);
  });

  it.each(Object.keys(MESSAGES) as Locale[])('can all be shown in %s', (locale) => {
    const failures: string[] = [];
    for (const [path, text] of textsOf(MESSAGES[locale])) {
      const t = createTranslator({
        locale,
        messages: MESSAGES[locale] as Record<string, never>,
        onError: (error) => failures.push(`${path}: ${error.message}`),
      }) as unknown as { rich: (path: string, values: object) => unknown };
      const values = variablesOf(text).map((name) => [name, name === 'count' ? 3 : name]);
      const tags = tagsOf(text).map((tag) => [tag.replace(/\W/g, ''), (inside: string) => inside]);
      for (const schoolType of ['kindergarten', 'other']) {
        t.rich(path, { ...Object.fromEntries([...values, ...tags]), schoolType });
      }
    }
    expect(failures).toEqual([]);
  });

  it.each(TRANSLATIONS)('are not left in French in %s', (locale) => {
    const french = new Map(sayingsOf(fr));
    const forgotten = sayingsOf(MESSAGES[locale]).filter(
      ([path, text]) =>
        french.get(path) === text && isSentence(text) && !IN_ANOTHER_LANGUAGE.includes(path),
    );
    expect(forgotten).toEqual([]);
  });
});
