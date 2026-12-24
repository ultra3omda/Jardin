import { STUDENT_IMPORT_RELATIONS, SUPPORTED_LOCALES } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import type { ImportCells } from './import-columns';
import { parseDay, readRow } from './import-row';

const CELLS: ImportCells = {
  firstName: 'Lina',
  lastName: 'Ben Ali',
  dateOfBirth: '2018-09-15',
  sex: 'F',
  classroom: 'CP-A',
  parentEmail: 'Parent@Example.tn',
  relationType: '',
  schoolYear: '',
  nationality: '',
  city: '',
  country: '',
  motherTongue: '',
  siblingsCount: '',
};

function read(changes: Partial<ImportCells>) {
  return readRow({ ...CELLS, ...changes });
}

describe('parseDay', () => {
  it.each([
    ['2018-09-15', '2018-09-15'],
    ['15/09/2018', '2018-09-15'],
    ['5.9.2018', '2018-09-05'],
    ['05-09-2018', '2018-09-05'],
    ['29/02/2020', '2020-02-29'],
  ])('reads %s', (text, day) => {
    expect(parseDay(text)?.toISOString().slice(0, 10)).toBe(day);
  });

  it.each(['2018-02-31', '2018-13-05', '29/02/2019', '15/09/18', '43358', 'hier', ''])(
    'does not read "%s"',
    (text) => {
      expect(parseDay(text)).toBeNull();
    },
  );
});

describe('readRow', () => {
  it('reads a line that only has what is required', () => {
    expect(read({})).toEqual({
      pupil: {
        firstName: 'Lina',
        lastName: 'Ben Ali',
        dateOfBirth: new Date('2018-09-15'),
        sex: 'F',
        classroom: 'CP-A',
        parentEmail: 'parent@example.tn',
        relationType: 'OTHER',
        schoolYear: '',
        nationality: null,
        city: null,
        country: null,
        motherTongue: null,
        siblingsCount: 0,
      },
    });
  });

  it('reads the words and codes people type', () => {
    expect(
      read({
        sex: 'fille',
        relationType: 'Mère',
        schoolYear: '2026/2027',
        nationality: 'tn',
        motherTongue: 'AR',
        siblingsCount: '2',
      }),
    ).toMatchObject({
      pupil: {
        sex: 'F',
        relationType: 'MOTHER',
        schoolYear: '2026-2027',
        nationality: 'TN',
        motherTongue: 'ar',
        siblingsCount: 2,
      },
    });
  });

  it.each(SUPPORTED_LOCALES)('reads who the parent is to the child in %s', (locale) => {
    for (const [relationType, word] of Object.entries(STUDENT_IMPORT_RELATIONS[locale])) {
      expect(read({ relationType: word })).toMatchObject({ pupil: { relationType } });
    }
  });

  it.each([
    ['M', ['m', 'Garçon', 'Male', 'boy', 'Masculino', 'niño', 'ذكر', 'ولد']],
    ['F', ['f', 'Fille', 'Female', 'girl', 'Femenino', 'niña', 'أنثى', 'بنت']],
  ])('reads %s in the words of the four languages', (sex, words) => {
    for (const word of words) expect(read({ sex: word })).toMatchObject({ pupil: { sex } });
  });

  it('gives every problem of a line at once, in the words of the file', () => {
    const { problems } = read({
      firstName: '',
      dateOfBirth: '2018-02-31',
      sex: 'x',
      parentEmail: 'sonia',
      schoolYear: '2026-2028',
      siblingsCount: '-1',
    }) as { problems: string[] };

    expect(problems).toHaveLength(6);
    expect(problems[0]).toBe('Prénom : à remplir');
    expect(problems[1]).toContain('« 2018-02-31 »');
  });

  it.each(['2099-01-01', '1918-09-15'])('does not believe that a pupil was born on %s', (day) => {
    expect(read({ dateOfBirth: day })).toEqual({
      problems: [`Date de naissance : vérifiez l'année (${day})`],
    });
  });

  it('asks for what is missing once, not twice', () => {
    expect(read({ parentEmail: '', dateOfBirth: '', sex: '' })).toEqual({
      problems: ['Date de naissance : à remplir', 'Sexe : à remplir', 'Email parent : à remplir'],
    });
  });
});
