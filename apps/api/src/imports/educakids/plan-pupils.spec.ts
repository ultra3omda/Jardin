import { describe, expect, it } from 'vitest';

import type { ExportedPupil } from './export-files';
import { planPupils, type PupilsInput, type PupilsPlan } from './plan-pupils';
import type { KnownPupil } from './school-snapshot';

const row = (ekId: string | null, data: Partial<ExportedPupil> = {}): ExportedPupil => ({
  line: 7,
  ekId,
  groupId: '710',
  groupLabel: 'Jardin 3 ans: Les Essais',
  name: 'Testfam Sami',
  birthDate: '2021-03-04',
  phone: '20123456',
  sex: 'M',
  ...data,
});

/** A pupil an earlier import wrote, and that nobody touched since. */
const known = (ekId: string | null, data: Partial<KnownPupil> = {}): KnownPupil => ({
  id: `pupil-${ekId ?? 'by-hand'}`,
  ekId,
  firstName: 'Sami',
  lastName: 'Testfam',
  dateOfBirth: '2021-03-04',
  sex: 'M',
  classId: 'c1',
  classroom: 'Les Essais',
  classYear: '2026-2027',
  parentEmail: '',
  hasLeft: false,
  parentIds: [],
  editedFields: new Set(),
  ...data,
});

function plan(rows: ExportedPupil[], input: Partial<PupilsInput> = {}): PupilsPlan {
  let created = 0;
  return planPupils({
    rows,
    paymentNames: [],
    pupils: [],
    classOf: () => ({ id: 'c1', name: 'Les Essais' }),
    schoolYear: '2026-2027',
    today: '2026-12-23',
    defaultSex: null,
    newId: () => `new-${++created}`,
    ...input,
  });
}

const codes = ({ remarks }: PupilsPlan) => remarks.map(({ code, item }) => `${code} ${item}`);

describe('planPupils, for a pupil the school does not have', () => {
  it('writes the whole file, enrolled on the first day of the year', () => {
    const { create, remarks } = plan([row('101')]);

    expect(create).toEqual([
      {
        id: 'new-1',
        ekId: '101',
        firstName: 'Sami',
        lastName: 'Testfam',
        dateOfBirth: '2021-03-04',
        sex: 'M',
        classId: 'c1',
        classroom: 'Les Essais',
        enrollmentDate: '2026-09-01',
      },
    ]);
    expect(remarks).toEqual([]);
  });

  it('does not enrol a baby before they are born', () => {
    const { create } = plan([row('101', { birthDate: '2026-10-05' })]);

    expect(create[0]?.enrollmentDate).toBe('2026-10-05');
  });

  it('leaves aside a row it cannot use, and names it by its number', () => {
    const { create, remarks } = plan([
      row(null),
      row('102', { birthDate: null }),
      row('103', { name: '' }),
      row('104', { birthDate: '2026-12-24' }),
      row('105', { name: '', birthDate: null }),
    ]);

    expect(create).toEqual([]);
    expect(remarks.map(({ code }) => code)).toEqual(Array(5).fill('unusable-pupils'));
    expect(remarks.map(({ item }) => item)).toEqual([
      'ligne 7 de students.json (sans numéro)',
      'élève#102 (sans date de naissance)',
      'élève#103 (sans nom)',
      'élève#104 (date de naissance à venir)',
      'élève#105 (sans nom, sans date de naissance)',
    ]);
  });

  it('imports once a pupil who is in two groups', () => {
    const plans = plan([row('101'), row('101', { groupId: '711' })]);

    expect(plans.create).toHaveLength(1);
    expect(codes(plans)).toEqual(['unusable-pupils élève#101 (dans deux groupes)']);
  });

  it('points at two numbers that look like one child', () => {
    const plans = plan([row('101'), row('102', { name: 'testfam SAMI' })]);

    expect(plans.create).toHaveLength(2);
    expect(codes(plans)).toEqual(['same-identity élève#101', 'same-identity élève#102']);
  });

  it('lists the names it had to guess, and an unlikely age', () => {
    const plans = plan([
      row('101', { name: 'Testfam Exemple Lina' }),
      row('102', { name: 'Testfam Exemple Adam', birthDate: '1999-01-01' }),
    ]);

    expect(codes(plans)).toEqual([
      'guessed-names élève#101',
      'guessed-names élève#102',
      'unlikely-birth-dates élève#102',
    ]);
  });

  it('reads the first name in the payments', () => {
    const { create, remarks } = plan([row('101', { name: 'Testfam Mohamed Amine' })], {
      paymentNames: ['Inconnu Fantome', 'mohamed amine TESTFAM'],
    });

    expect(create[0]).toMatchObject({ firstName: 'Mohamed Amine', lastName: 'Testfam' });
    expect(remarks).toEqual([]);
  });
});

describe('planPupils, for a pupil whose sex EducaKids does not know', () => {
  const rows = [
    ...Array.from({ length: 20 }, (_, index) =>
      row(String(index + 1), { name: `Testfam A${index}` }),
    ),
    row('101', { sex: null }),
  ];

  it('does not choose a sex by itself', () => {
    const plans = plan(rows);

    expect(plans.create.map(({ ekId }) => ekId)).not.toContain('101');
    expect(codes(plans)).toEqual(['unknown-sex élève#101']);
  });

  it('writes the one it was given, and lists the pupil to correct', () => {
    const plans = plan(rows, { defaultSex: 'M' });

    expect(plans.create.find(({ ekId }) => ekId === '101')?.sex).toBe('M');
    expect(codes(plans)).toEqual(['default-sex élève#101']);
  });

  it('does not believe that one pupil in five has none: a column has moved', () => {
    const plans = plan(rows.slice(16), { defaultSex: 'M' });

    expect(plans.create).toHaveLength(5);
    expect(codes(plans)).toEqual(['unknown-sex élève#101']);
  });

  it('leaves the sex of a pupil who is already there', () => {
    const plans = plan([...rows.slice(0, 20), row('101', { sex: null, name: 'Testfam Lina' })], {
      pupils: [known('101', { sex: 'F', firstName: 'Lina' })],
    });

    expect(plans.update).toEqual([]);
    expect(codes(plans)).toEqual([]);
  });
});

describe('planPupils, for a pupil an earlier import wrote', () => {
  it('changes nothing when nothing has changed', () => {
    const plans = plan([row('101')], { pupils: [known('101')] });

    expect(plans).toMatchObject({ create: [], update: [], remarks: [] });
    expect(plans.pupils).toMatchObject([{ id: 'pupil-101', ekId: '101', isNew: false }]);
  });

  it('follows EducaKids for what nobody changed in Klasso', () => {
    const plans = plan([row('101', { name: 'Testfam Samy', birthDate: '2021-04-03', sex: 'F' })], {
      pupils: [known('101')],
      classOf: () => ({ id: 'c2', name: 'Les Tests' }),
    });

    expect(plans.update).toEqual([
      {
        id: 'pupil-101',
        ekId: '101',
        before: expect.objectContaining({ id: 'pupil-101' }),
        changes: {
          firstName: 'Samy',
          lastName: 'Testfam',
          dateOfBirth: '2021-04-03',
          sex: 'F',
          classId: 'c2',
          classroom: 'Les Tests',
        },
      },
    ]);
  });

  it('leaves what the school changed, and says so', () => {
    const plans = plan([row('101', { name: 'Testfam Samy', birthDate: '2021-04-03', sex: 'F' })], {
      pupils: [
        known('101', { editedFields: new Set(['firstName', 'dateOfBirth', 'sex', 'classroom']) }),
      ],
      classOf: () => ({ id: 'c2', name: 'Les Tests' }),
    });

    expect(plans.update).toEqual([]);
    expect(codes(plans)).toEqual(['kept-by-hand élève#101 (nom, date de naissance, sexe, classe)']);
  });

  it('moves up a pupil who is still in a class of last year, whoever put them there', () => {
    const plans = plan([row('101')], {
      pupils: [
        known('101', {
          classId: 'old',
          classYear: '2025-2026',
          editedFields: new Set(['classId']),
        }),
      ],
    });

    expect(plans.update[0]?.changes).toEqual({ classId: 'c1', classroom: 'Les Essais' });
  });

  it('never sends a pupil back to a former year', () => {
    const plans = plan([row('101')], {
      pupils: [known('101', { classId: 'next', classYear: '2026-2027' })],
      schoolYear: '2025-2026',
    });

    expect(plans.update).toEqual([]);
    expect(codes(plans)).toEqual(['kept-by-hand élève#101 (classe)']);
  });

  it('gives a class back to a pupil who lost theirs, unless the school took it away', () => {
    const lost = known('101', { classId: null, classYear: null });

    expect(plan([row('101')], { pupils: [lost] }).update[0]?.changes).toEqual({
      classId: 'c1',
      classroom: 'Les Essais',
    });
    expect(
      plan([row('101')], { pupils: [{ ...lost, editedFields: new Set(['classId']) }] }).update,
    ).toEqual([]);
  });

  it('corrects a name cut at the wrong place once the payments prove it', () => {
    const wrong = known('101', { firstName: 'Amine', lastName: 'Testfam Mohamed' });
    const rows = [row('101', { name: 'Testfam Mohamed Amine' })];

    const guess = plan(rows, { pupils: [wrong] });
    expect(guess.update).toEqual([]);
    expect(codes(guess)).toEqual(['guessed-names élève#101']);

    const proof = plan(rows, { pupils: [wrong], paymentNames: ['Mohamed Amine Testfam'] });
    expect(proof.update[0]?.changes).toEqual({
      firstName: 'Mohamed Amine',
      lastName: 'Testfam',
    });
  });

  it('leaves the file of a pupil who has left', () => {
    const plans = plan([row('101', { birthDate: '2021-04-03' })], {
      pupils: [known('101', { hasLeft: true })],
    });

    expect(plans.update).toEqual([]);
    expect(codes(plans)).toEqual(['left-in-klasso élève#101']);
  });

  it('does without a birth date it already has', () => {
    const plans = plan([row('101', { birthDate: null })], { pupils: [known('101')] });

    expect(plans).toMatchObject({ create: [], update: [], remarks: [] });
  });

  it('follows a child registered again under another number', () => {
    const plans = plan([row('202')], { pupils: [known('101')] });

    expect(plans.create).toEqual([]);
    expect(plans.update).toMatchObject([
      { id: 'pupil-101', ekId: '202', changes: { externalRef: 'ek-student-202' } },
    ]);
    expect(codes(plans)).toEqual([]);
  });

  it('does not mistake a child for another who is still in the export', () => {
    const plans = plan([row('101'), row('202')], { pupils: [known('101')] });

    expect(plans.update).toEqual([]);
    expect(plans.create.map(({ ekId }) => ekId)).toEqual(['202']);
  });

  it('says who is no longer in the export', () => {
    const plans = plan([row('101')], {
      pupils: [known('101'), known('102'), known('103', { hasLeft: true })],
    });

    expect(codes(plans)).toEqual(['absent-pupils élève#102']);
  });
});

describe('planPupils, for a pupil entered by hand', () => {
  it('recognises them by name and birth date instead of adding them again', () => {
    const plans = plan([row('101')], {
      pupils: [known(null, { firstName: 'SAMI', lastName: 'testfam' })],
    });

    expect(plans.create).toEqual([]);
    expect(plans.update).toMatchObject([
      { id: 'pupil-by-hand', ekId: '101', changes: { externalRef: 'ek-student-101' } },
    ]);
    expect(codes(plans)).toEqual([]);
  });

  it('asks whether it is the right school when others are there', () => {
    const plans = plan([row('101')], {
      pupils: [known(null, { firstName: 'Lina', lastName: 'Autrefam' })],
    });

    expect(plans.create).toHaveLength(1);
    expect(plans.remarks.map(({ code }) => code)).toEqual(['other-pupils']);
  });

  it('does not tie two numbers to one file', () => {
    const plans = plan([row('101'), row('102')], { pupils: [known(null)] });

    expect(plans.update).toEqual([]);
    expect(plans.create.map(({ ekId }) => ekId)).toEqual(['101', '102']);
    expect(plans.remarks.map(({ code }) => code)).toEqual([
      'same-identity',
      'same-identity',
      'other-pupils',
    ]);
  });

  it('does not choose between two pupils of the same name and birth date', () => {
    const plans = plan([row('101')], {
      pupils: [known(null, { id: 'one' }), known(null, { id: 'two' })],
    });

    expect(plans.create).toHaveLength(1);
    expect(plans.remarks.map(({ code }) => code)).toEqual(['other-pupils', 'other-pupils']);
  });
});
