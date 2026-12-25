import { describe, expect, it } from 'vitest';

import { codes, known, plan, row } from '../../../test/support/educakids-pupils';
import type { KnownPupil } from './school-snapshot';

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

  it('leaves the sex of a pupil who is already there, and asks to check it', () => {
    const plans = planKnownLina();

    expect(plans.update).toEqual([]);
    expect(codes(plans)).toEqual(['sex-to-check élève#101']);
  });

  it('asks nothing once the school has chosen it', () => {
    expect(codes(planKnownLina({ editedFields: new Set(['sex']) }))).toEqual([]);
  });

  /** An earlier import had to choose a sex, which EducaKids still does not give. */
  function planKnownLina(file: Partial<KnownPupil> = {}) {
    return plan([...rows.slice(0, 20), row('101', { sex: null, name: 'Testfam Lina' })], {
      pupils: [known('101', { sex: 'F', firstName: 'Lina', ...file })],
    });
  }
});
