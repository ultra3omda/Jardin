import { SUPPORTED_LOCALES } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { foldName } from '../../classes/class-lookup';
import { namedColumns } from '../named-columns';
import { IMPORT_ENTITIES } from '../registry';
import { importTexts, type ImportTexts } from './index';

const LISTS = IMPORT_ENTITIES.map((list) => [list.id, list] as const);
const REFUSED = { megabytes: 5, max: 9, cells: ['B7'], others: 2, columns: ['X'] };

function wordsOf(texts: unknown, name = ''): string[] {
  // The people, places and numbers of the models are the same in every language.
  if (name === 'example') return [];
  if (typeof texts === 'string') return [texts];
  if (typeof texts === 'function') return [String(texts('Xx', 'Yy'))];
  return Object.entries(texts as object).flatMap(([key, value]) => wordsOf(value, key));
}

/** Everything these texts can say, with a value wherever one is expected. */
const everythingSaid = ({ refusal, either: _either, ...texts }: ImportTexts): string[] => [
  ...wordsOf(texts),
  ...Object.values(refusal).map((say) => (say as (values: typeof REFUSED) => string)(REFUSED)),
];

describe.each(SUPPORTED_LOCALES)('The texts of the imports in %s', (locale) => {
  const texts = importTexts(locale);

  it.each(LISTS)('name every column of the list %s', (_, list) => {
    const nameless = namedColumns(list, texts).filter(({ key, label }) => label === key);

    expect(nameless).toEqual([]);
  });

  it('give a name that a spreadsheet takes for a sheet', () => {
    const sheets = [...Object.values(texts.lists).map(({ label }) => label), texts.help.sheet];

    for (const name of sheets) expect(name).toMatch(/^[^*?:\\/[\]]{1,31}$/);
  });
});

describe.each(['en', 'ar', 'es'] as const)('The texts of the imports in %s', (locale) => {
  it.each([false, true])('hold no sentence in French (kindergarten: %s)', (isKindergarten) => {
    const french = new Set(everythingSaid(importTexts('fr', isKindergarten)));
    const kept = everythingSaid(importTexts(locale, isKindergarten)).filter(
      // A single word may be the same in two languages: « Parents », « Code », « Halal »…
      (text) => text.includes(' ') && french.has(text),
    );

    expect(kept).toEqual([]);
  });
});

describe('The texts of the imports in Arabic', () => {
  it.each([false, true])(
    'show a day and a year in the order they are typed (kindergarten: %s)',
    (isKindergarten) => {
      const texts = importTexts('ar', isKindergarten);
      const said = [...everythingSaid(texts), texts.cell.notADay('demain', 2026)];

      expect(said.filter((text) => /(^|[^\u200e\d-])\d+(-\d+)+/.test(text))).toEqual([]);
    },
  );
});

describe('The titles of a file', () => {
  it.each(LISTS)('stand for one column of %s, whatever the language they are in', (_, list) => {
    const columnOf = new Map<string, string>();
    for (const { key, titles } of namedColumns(list, importTexts())) {
      for (const title of titles) {
        expect(columnOf.get(foldName(title)) ?? key, title).toBe(key);
        columnOf.set(foldName(title), key);
      }
    }
  });
});

describe('The titles that people type', () => {
  /** The columns that some titles are read as, in their order. */
  const readAs = (id: 'parents' | 'students' | 'transport-assignments', ...titles: string[]) => {
    const list = IMPORT_ENTITIES.find((entity) => entity.id === id)!;
    const columns = namedColumns(list, importTexts());
    return titles.map(
      (typed) =>
        columns.find((column) => column.titles.some((title) => foldName(title) === foldName(typed)))
          ?.key,
    );
  };

  it('are read whatever their case, their accents and their usual wording', () => {
    expect(
      readAs(
        'students',
        'NOM DE FAMILLE',
        'prenom',
        'naissance',
        'Genre',
        'groupe',
        'E-mail des parents',
      ),
    ).toEqual(['lastName', 'firstName', 'dateOfBirth', 'sex', 'classroom', 'parentEmail']);
    expect(readAs('parents', 'Prénoms', 'Surname', 'Adresse e-mail')).toEqual([
      'firstName',
      'lastName',
      'email',
    ]);
  });

  it('are still those of the older models', () => {
    expect(readAs('transport-assignments', 'Élève', 'Ligne', 'Sens')).toEqual([
      'student',
      'route',
      'direction',
    ]);
  });
});

describe('The words of a kindergarten', () => {
  it.each([
    ['fr', 'Enfants', 'Groupes', 'Animateurs'],
    ['en', 'Children', 'Groups', 'Educators'],
    ['es', 'Niños', 'Grupos', 'Educadores'],
    ['ar', 'الأطفال', 'المجموعات', 'المنشّطون'],
  ] as const)('name its lists in %s', (locale, children, groups, educators) => {
    const { lists } = importTexts(locale, true);

    expect([lists.students.label, lists.classes.label, lists.teachers.label]).toEqual([
      children,
      groups,
      educators,
    ]);
  });
});
