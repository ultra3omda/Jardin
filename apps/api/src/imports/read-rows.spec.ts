import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { CellReader } from './cell-reader';
import type { NamedColumn } from './named-columns';
import { readRows } from './read-rows';
import { importTexts } from './texts';

const column = (key: string, label: string, required = false): NamedColumn => ({
  key,
  label,
  required,
  example: '',
  titles: [key, label],
});

const COLUMNS = [
  column('name', 'Nom', true),
  column('departure', 'Départ'),
  column('active', 'Actif'),
  column('weight', 'Coefficient'),
  column('start', 'Début'),
  column('year', 'Année scolaire'),
  column('email', 'Email'),
  column('diet', 'Régime'),
];

const rowSchema = (read: CellReader) =>
  z.object({
    name: read.words(10),
    departure: read.clock().optional(),
    active: read.yesOrNo().optional(),
    weight: read.decimalNumber(1, 10).optional(),
    start: read.day().optional(),
    year: read.schoolYear().optional(),
    email: read.emailAddress().optional(),
    diet: read.oneOf(({ words }) => words.regimes, { OTHER: ['spécial'] }).optional(),
  });

const table = (header: string, lines: string[]) => ({
  headers: header.split('|'),
  lines: lines.map((line, index) => ({ line: index + 2, cells: line.split('|') })),
});

/** What is read of a file written as in a spreadsheet, a line per text. */
function read(header: string, ...lines: string[]) {
  return readRows({ columns: COLUMNS, rowSchema }, table(header, lines), importTexts());
}

/** What one cell gives, or the sentence that refuses it. */
function cell(label: string, typed: string): unknown {
  const { rows, errors } = read(`Nom|${label}`, `Lina|${typed}`);
  if (errors.length > 0) return errors[0]?.message;
  const { name: _name, ...others } = rows[0]!.data;
  return Object.values(others)[0];
}

describe('readRows', () => {
  it('finds the columns whatever the case, the accents and the order', () => {
    const { rows } = read('ANNEE SCOLAIRE|nom|depart', '2026-2027|Lina|07:30');

    expect(rows).toEqual([
      { row: 2, data: { name: 'Lina', year: '2026-2027', departure: '07:30' } },
    ]);
  });

  it('also takes the codes that older templates have for titles', () => {
    expect(read('name|departure', 'Lina|07:30').rows[0]?.data).toMatchObject({ name: 'Lina' });
  });

  it('says which columns are missing', () => {
    expect(() => read('Prénom|Départ', 'Lina|07:30')).toThrow(
      expect.objectContaining({
        response: {
          code: 'IMPORT_COLUMNS_MISSING',
          columns: ['Nom'],
          message: 'Colonnes introuvables dans la première ligne du fichier : Nom.',
        },
      }),
    );
  });

  it('names the columns nothing is read from, a second one of the same name included', () => {
    expect(read('Nom|Remarque|Nom', 'Lina|x|Adam')).toMatchObject({
      rows: [{ data: { name: 'Lina' } }],
      ignoredColumns: ['Remarque', 'Nom'],
    });
  });

  it('reads a blank cell as a column the file does not have: it says nothing', () => {
    expect(read('Nom|Départ|Coefficient|Régime', 'Lina|||').rows[0]?.data).toEqual({
      name: 'Lina',
    });
  });

  it('gives every problem of a line at once, in the words of the file', () => {
    const { rows, errors } = read('Nom|Départ|Régime', '|midi|vegan', 'Lina|08:00|');

    expect(rows.map(({ row }) => row)).toEqual([3]);
    expect(errors).toEqual([
      {
        row: 2,
        message: [
          'Nom : à remplir',
          "Départ : « midi » n'est pas une heure (07:30 par exemple)",
          "Régime : « vegan » n'est pas reconnu (Standard, Végétarien, Halal, Sans porc ou Autre)",
        ].join(' ; '),
      },
    ]);
  });

  it('says it in the language of its reader, under the titles that the file has', () => {
    const sheet = table('Nom|Départ', ['|midi']);

    expect(readRows({ columns: COLUMNS, rowSchema }, sheet, importTexts('en')).errors).toEqual([
      {
        row: 2,
        message: 'Nom: to be filled in; Départ: “midi” is not a time (07:30 for example)',
      },
    ]);
  });

  it('does not repeat on every line a title that never ends', () => {
    const sheet = table(`Nom${'-'.repeat(500)}`, ['']);
    const { errors } = readRows({ columns: COLUMNS, rowSchema }, sheet, importTexts());

    expect(errors).toEqual([{ row: 2, message: 'Nom : à remplir' }]);
  });

  it('does not trust a line whose cells were shifted by a separator', () => {
    const { rows, errors } = read('Nom|Départ', 'Lina|07:30|x', 'Adam|08:00|');

    expect(rows.map(({ row }) => row)).toEqual([3]);
    expect(errors[0]?.message).toMatch(/3 colonnes au lieu de 2.*guillemets/);
  });

  it.each(['#N/A', '#VALEUR!', '#REF!', '#NOM?', '#DIV/0!'])(
    'does not take the error %s of a spreadsheet for a text',
    (typed) => {
      expect(cell('Régime', typed)).toBe(`Régime : « ${typed} » est une erreur de votre tableur`);
      expect(read('Nom', typed).errors).toHaveLength(1);
    },
  );
});

describe('the cells', () => {
  it.each([
    ['7:30', '07:30'],
    ['07:30:00', '07:30'],
    ['7h30', '07:30'],
    ['7 h', '07:00'],
    ['25:00', expect.stringContaining("n'est pas une heure")],
    ['07:61', expect.stringContaining("n'est pas une heure")],
  ])('read the hour %s', (typed, expected) => {
    expect(cell('Départ', typed)).toEqual(expected);
  });

  it.each([
    ['oui', true],
    ['VRAI', true],
    ['true', true],
    ['1', true],
    ['Non', false],
    ['FAUX', false],
    ['0', false],
    ['peut-être', expect.stringContaining('oui ou non')],
  ])('read %s as an answer', (typed, expected) => {
    expect(cell('Actif', typed)).toEqual(expected);
  });

  it.each([
    ['1,5', 1.5],
    ['4', 4],
    ['12', expect.stringContaining('de 1 à 10')],
    ['deux', expect.stringContaining('de 1 à 10')],
  ])('read the number %s', (typed, expected) => {
    expect(cell('Coefficient', typed)).toEqual(expected);
  });

  it.each([
    ['15/09/2026', new Date('2026-09-15')],
    ['2026-09-15', new Date('2026-09-15')],
    ['31/02/2026', expect.stringContaining("n'est pas une date")],
  ])('read the day %s', (typed, expected) => {
    expect(cell('Début', typed)).toEqual(expected);
  });

  it.each([
    ['2026/2027', '2026-2027'],
    ['2026-2028', expect.stringContaining("n'est pas une année scolaire")],
  ])('read the school year %s', (typed, expected) => {
    expect(cell('Année scolaire', typed)).toEqual(expected);
  });

  it('read an address as it will be used', () => {
    expect(cell('Email', 'Lina@Ecole.Example')).toBe('lina@ecole.example');
    expect(cell('Email', 'lina')).toBe("Email : « lina » n'est pas une adresse e-mail");
  });

  it.each([
    ['Végétarien', 'VEGETARIAN'],
    ['vegetarian', 'VEGETARIAN'],
    ['sin cerdo', 'NO_PORK'],
    ['حلال', 'HALAL'],
    ['NO_PORK', 'NO_PORK'],
    ['special', 'OTHER'],
  ])('read the word %s in any language', (typed, expected) => {
    expect(cell('Régime', typed)).toBe(expected);
  });

  it.each([
    ['yes', true],
    ['Sí', true],
    ['نعم', true],
    ['no', false],
    ['لا', false],
  ])('read the answer %s in any language', (typed, expected) => {
    expect(cell('Actif', typed)).toBe(expected);
  });

  it('refuse a text that is too long', () => {
    expect(read('Nom', 'x'.repeat(11)).errors[0]?.message).toBe('Nom : 10 caractères au plus');
  });
});
