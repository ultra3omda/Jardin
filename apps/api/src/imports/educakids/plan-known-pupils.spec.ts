import { describe, expect, it } from 'vitest';

import { codes, known, plan, row } from '../../../test/support/educakids-pupils';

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
