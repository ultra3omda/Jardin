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
const IN_ANOTHER_LANGUAGE = ['landing.hero.subtitleAr'];

function textsOf(value: unknown, path = ''): [path: string, text: string][] {
  if (typeof value !== 'object' || value === null) return [[path, String(value)]];
  return Object.entries(value).flatMap(([key, child]) =>
    textsOf(child, path ? `${path}.${key}` : key),
  );
}

const variablesOf = (text: string) =>
  [...new Set([...text.matchAll(/\{(\w+)[},]/g)].map(([, name]) => name))].sort();
const tagsOf = (text: string) => [...new Set(text.match(/<\/?\w+>/g) ?? [])].sort();
const formsOf = (text: string) =>
  text.includes(', plural,')
    ? [...text.matchAll(/\b(zero|one|two|few|many|other) \{/g)].map(([, form]) => form).join()
    : 'none';

/** What the words of a text must carry along, whatever the language. */
const describeTexts = (texts: object, read: (text: string) => unknown) =>
  Object.fromEntries(textsOf(texts).map(([path, text]) => [path, read(text)]));

describe('the texts of the site', () => {
  it.each(TRANSLATIONS)('are all there in %s, with the variables and tags of French', (locale) => {
    const parts = (text: string) => [...variablesOf(text), ...tagsOf(text)];
    expect(describeTexts(MESSAGES[locale], parts)).toEqual(describeTexts(fr, parts));
  });

  it.each(TRANSLATIONS)('count the way %s does', (locale) => {
    const expected = describeTexts(fr, (text) =>
      formsOf(text) === 'none' ? 'none' : FORMS[locale],
    );
    expect(describeTexts(MESSAGES[locale], formsOf)).toEqual(expected);
  });

  it('have both forms of a number in French', () => {
    const forms = new Set(textsOf(fr).map(([, text]) => formsOf(text)));
    expect([...forms].filter((form) => form !== 'none' && form !== FORMS.fr)).toEqual([]);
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
      t.rich(path, Object.fromEntries([...values, ...tags]));
    }
    expect(failures).toEqual([]);
  });

  it.each(TRANSLATIONS)('are not left in French in %s', (locale) => {
    const french = new Map(textsOf(fr));
    const isSentence = (text: string) => (text.match(/\p{L}{2,}/gu) ?? []).length > 1;
    const forgotten = textsOf(MESSAGES[locale]).filter(
      ([path, text]) =>
        french.get(path) === text && isSentence(text) && !IN_ANOTHER_LANGUAGE.includes(path),
    );
    expect(forgotten).toEqual([]);
  });
});
