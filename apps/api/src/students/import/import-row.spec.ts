import {
  type Locale,
  STUDENT_IMPORT_FIELDS,
  STUDENT_IMPORT_HEADINGS,
  STUDENT_IMPORT_RELATIONS,
  type StudentImportField,
  SUPPORTED_LOCALES,
} from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { namedColumns } from '../../imports/named-columns';
import { readLines } from '../../imports/read-rows';
import { STUDENTS_ENTITY } from '../../imports/registry/students.entity';
import { importTexts } from '../../imports/texts';
import { parseDay, pupilRow } from './import-row';

const TYPED: Partial<Record<StudentImportField, string>> = {
  firstName: 'Lina',
  lastName: 'Ben Ali',
  dateOfBirth: '2018-09-15',
  sex: 'F',
  classroom: 'CP-A',
  parentEmail: 'Parent@Example.tn',
};

/** What is read of a line of the model, or all that is wrong with it. */
function read(changes: Partial<Record<StudentImportField, string>>, locale: Locale = 'fr') {
  const typed = { ...TYPED, ...changes };
  const texts = importTexts(locale);
  const { lines } = readLines(
    { columns: namedColumns(STUDENTS_ENTITY, texts), rowSchema: pupilRow },
    {
      headers: STUDENT_IMPORT_FIELDS.map((field) => STUDENT_IMPORT_HEADINGS[locale][field]),
      lines: [{ line: 2, cells: STUDENT_IMPORT_FIELDS.map((field) => typed[field] ?? '') }],
    },
    texts,
  );
  const [line] = lines;
  return line && 'data' in line ? { pupil: line.data } : { problems: line?.problems };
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

describe('pupilRow', () => {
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
        schoolYear: undefined,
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
      relationType: 'voisin',
      schoolYear: '2026-2028',
      nationality: 'Tunisie',
      siblingsCount: '-1',
    });

    expect(problems).toEqual([
      'Prénom : à remplir',
      "Date de naissance : « 2018-02-31 » n'est pas une date (15/09/2018 ou 2018-09-15)",
      "Sexe : « x » n'est pas reconnu (M ou F)",
      "Email parent : « sonia » n'est pas une adresse e-mail",
      "Lien parent : « voisin » n'est pas reconnu (Mère, Père, Tuteur légal ou Autre)",
      "Année scolaire : « 2026-2028 » n'est pas une année scolaire (2026-2027)",
      'Nationalité : un code de deux lettres est attendu, TN par exemple',
      'Frères et sœurs : un nombre de 0 à 20 est attendu',
    ]);
  });

  it('says them in the language of its reader', () => {
    expect(read({ firstName: '', sex: 'س' }, 'ar')).toEqual({
      problems: ['الاسم: خانة يجب ملؤها', 'الجنس: «س» غير معروف (ذكر أو أنثى)'],
    });
  });

  it.each(['2099-01-01', '1918-09-15'])('does not believe that a pupil was born on %s', (day) => {
    expect(read({ dateOfBirth: day })).toEqual({
      problems: [`Date de naissance : vérifiez l'année (${day})`],
    });
  });

  it('does not take the error of a spreadsheet for a name', () => {
    expect(read({ lastName: '#N/A' })).toEqual({
      problems: ['Nom : « #N/A » est une erreur de votre tableur'],
    });
  });

  it('asks for what is missing once, not twice', () => {
    expect(read({ parentEmail: '', dateOfBirth: '', sex: '' })).toEqual({
      problems: ['Date de naissance : à remplir', 'Sexe : à remplir', 'Email parent : à remplir'],
    });
  });
});
