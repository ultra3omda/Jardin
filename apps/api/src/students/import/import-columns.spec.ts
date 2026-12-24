import {
  STUDENT_IMPORT_FIELDS,
  STUDENT_IMPORT_HEADINGS,
  SUPPORTED_LOCALES,
} from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { readHeader, toCells } from './import-columns';

const EVERY_COLUMN_IN_ORDER = Object.fromEntries(
  STUDENT_IMPORT_FIELDS.map((field, index) => [field, index]),
);

describe('readHeader', () => {
  it.each(SUPPORTED_LOCALES)('reads the headings of the model in %s', (locale) => {
    const headings = STUDENT_IMPORT_FIELDS.map((field) => STUDENT_IMPORT_HEADINGS[locale][field]);

    expect(readHeader(headings)).toEqual({ position: EVERY_COLUMN_IN_ORDER, ignored: [] });
  });

  it('reads the older models, whose headings are the names of the columns', () => {
    expect(readHeader(STUDENT_IMPORT_FIELDS)).toEqual({
      position: EVERY_COLUMN_IN_ORDER,
      ignored: [],
    });
  });

  it('does not mind the case, the accents nor the other usual words', () => {
    const { position } = readHeader([
      'NOM DE FAMILLE',
      'prenom',
      'naissance',
      'Genre',
      'groupe',
      'E-mail des parents',
    ]);

    expect(position).toEqual({
      lastName: 0,
      firstName: 1,
      dateOfBirth: 2,
      sex: 3,
      classroom: 4,
      parentEmail: 5,
    });
  });

  it('says which headings nothing is read from, a second column of the same name included', () => {
    const headings = ['Prénom', 'Nom', 'Date de naissance', 'Sexe', 'Classe', 'Email parent'];

    expect(readHeader([...headings, 'Téléphone', '', 'Nom']).ignored).toEqual(['Téléphone', 'Nom']);
  });

  it('refuses a file that lacks what a pupil cannot do without, and names it', () => {
    expect(() => readHeader(['Prénom', 'Nom', 'Ville'])).toThrowError(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'IMPORT_COLUMNS_MISSING',
          message: expect.stringMatching(/Date de naissance, Sexe, Classe, Email parent\.$/),
          // For a screen that names them in another language.
          columns: ['dateOfBirth', 'sex', 'classroom', 'parentEmail'],
        }),
      }),
    );
  });
});

describe('toCells', () => {
  it('puts each cell under its field, and an empty text where the file has none', () => {
    const cells = toCells(['Ben Ali', 'Lina'], {
      position: { lastName: 0, firstName: 1, sex: 2 },
      ignored: [],
    });

    expect(cells).toMatchObject({ firstName: 'Lina', lastName: 'Ben Ali', sex: '', city: '' });
  });
});
