import { describe, expect, it } from 'vitest';

import type { ExportedTeacher } from './export-files';
import { planTeachers, type TeachersPlan } from './plan-teachers';
import type { KnownAccount } from './school-snapshot';

const row = (line: number, data: Partial<ExportedTeacher> = {}): ExportedTeacher => ({
  ref: `enseignant#${line}`,
  firstName: 'Mouna',
  lastName: 'Essaifam',
  birthDate: '1990-02-01',
  email: 'Mouna.Essaifam@example.tn',
  phone: '20123456',
  cin: '01234068',
  ...data,
});

/** A row EducaKids knows nothing about but the name. */
const nameOnly = { birthDate: null, email: '', phone: '', cin: '' };

const account = (id: string, data: Partial<KnownAccount> = {}): KnownAccount => ({
  id,
  externalRef: null,
  firstName: 'Mouna',
  lastName: 'Essaifam',
  email: `${id}@example.tn`,
  phone: null,
  isClosed: false,
  ...data,
});

function plan(
  rows: ExportedTeacher[],
  teachers: KnownAccount[] = [],
  otherAddresses: string[] = [],
): TeachersPlan {
  let created = 0;
  return planTeachers(
    rows,
    { teachers, otherAddresses: new Set(otherAddresses) },
    () => `teacher-${++created}`,
  );
}

/** The accounts a plan opens, as the next import finds them. */
const written = ({ create }: TeachersPlan): KnownAccount[] =>
  create.map(({ hasMailbox: _hasMailbox, ...teacher }) => ({ ...teacher, isClosed: false }));

const codes = ({ remarks }: TeachersPlan) => remarks.map(({ code, item }) => `${code} ${item}`);
const nothing = { create: [], update: [], remarks: [] };

describe('planTeachers, for new teachers', () => {
  it('opens an account at their address, without keeping their identity number', () => {
    const { create, remarks } = plan([row(2)]);

    expect(create).toEqual([
      {
        id: 'teacher-1',
        externalRef: expect.stringMatching(/^ek-teacher-v2-[0-9a-f]{32}$/),
        firstName: 'Mouna',
        lastName: 'Essaifam',
        email: 'mouna.essaifam@example.tn',
        hasMailbox: true,
        phone: '+216 20 123 456',
      },
    ]);
    expect(JSON.stringify(create)).not.toContain('01234068');
    expect(remarks).toEqual([]);
  });

  it.each(['', 'pas de mail', 'mouna@import.klasso.tn'])(
    'does not make up a mailbox for « %s »',
    (email) => {
      const plans = plan([row(2, { email })]);

      expect(plans.create).toMatchObject([
        { email: 'teacher-teacher-1@import.invalid', hasMailbox: false },
      ]);
      expect(codes(plans)).toEqual(['teachers-without-address enseignant#2']);
    },
  );

  it('gives to nobody the address typed for everybody', () => {
    const plans = plan([
      row(2, { email: 'ecole@example.tn' }),
      row(3, { email: 'ecole@example.tn', firstName: 'Sarra', cin: '01234069' }),
    ]);

    expect(plans.create.map(({ hasMailbox }) => hasMailbox)).toEqual([false, false]);
    expect(codes(plans)).toEqual([
      'teachers-without-address enseignant#2',
      'teachers-without-address enseignant#3',
    ]);
  });

  it('keeps apart two people who share a number or a filler', () => {
    const plans = plan([
      row(2, { cin: '00000000', email: '' }),
      row(3, { cin: '00000000', email: '', firstName: 'Sarra' }),
    ]);

    expect(plans.create.map(({ firstName }) => firstName)).toEqual(['Mouna', 'Sarra']);
    expect(new Set(plans.create.map(({ externalRef }) => externalRef)).size).toBe(2);
  });

  it('keeps apart two people of the same name', () => {
    const plans = plan([row(2), row(3, { cin: '01234069', email: '', phone: '' })]);

    expect(plans.create).toHaveLength(2);
  });

  it.each([
    ['the same number of identity', { firstName: 'Mona' }],
    ['less about them', { cin: '', phone: '' }],
  ])('takes once a person written twice, with %s', (_case, data) => {
    const plans = plan([row(2), row(3, data)]);

    expect(plans.create).toHaveLength(1);
    expect(codes(plans)).toEqual(['duplicate-teachers enseignant#3']);
  });

  it('leaves to the school the one it cannot name', () => {
    const plans = plan([row(2, { firstName: '', lastName: '' })]);

    expect(plans.create).toEqual([]);
    expect(codes(plans)).toEqual(['teacher-conflicts enseignant#2 (sans nom)']);
  });

  it('leaves to the school the one whose address opens another account', () => {
    const director = plan([row(2)], [], ['mouna.essaifam@example.tn']);
    const colleague = plan(
      [row(2)],
      [account('other', { firstName: 'Sarra', lastName: 'Autrefam', email: row(2).email })],
    );

    for (const plans of [director, colleague]) {
      expect(plans.create).toEqual([]);
      expect(codes(plans)).toEqual([
        'teacher-conflicts enseignant#2 (adresse e-mail d’un autre compte)',
      ]);
    }
  });
});

describe('planTeachers, for teachers who are already there', () => {
  it.each([
    ['everything', {}],
    ['no number of identity', { cin: '' }],
    ['nothing but an address', { cin: '', phone: '' }],
    ['nothing but a name', nameOnly],
  ])('finds the ones it opened itself, with %s', (_case, data) => {
    const first = plan([row(2, data)]);
    const again = plan([row(5, data)], written(first));

    expect(again).toEqual(nothing);
  });

  it('finds them after EducaKids learnt more, or something else, about them', () => {
    const first = written(plan([row(2, { cin: '', email: '' })]));

    expect(plan([row(2, { email: '' })], first)).toMatchObject({ create: [] });
    expect(plan([row(2, { email: '', phone: '98 765 401' })], first)).toMatchObject({ create: [] });
  });

  it.each([
    ['their number of identity', 'ek-teacher-1234068', {}],
    ['their phone', 'ek-teacher-20123456', { cin: '' }],
  ])('finds the ones the first import named after %s', (_case, externalRef, data) => {
    const known = account('mouna', { externalRef, email: 'teacher-x@import.klasso.tn' });
    const plans = plan([row(2, { email: '', ...data })], [known]);

    expect(plans.create).toEqual([]);
    // The number leaves the database for something that does not read as one.
    expect(plans.update).toEqual([
      { id: 'mouna', externalRef: expect.stringMatching(/^ek-teacher-v2-/) },
    ]);
  });

  it('finds by their address the ones the first import could not name', () => {
    const known = account('mouna', {
      externalRef: 'ek-teacher-cm0abcdefghijklmnopqrstuv',
      email: 'mouna.essaifam@example.tn',
    });

    expect(plan([row(2, { cin: '', phone: '' })], [known]).create).toEqual([]);
  });

  it('finds by their number the ones whose name was misspelt', () => {
    const data = { ...nameOnly, phone: '20 123 456' };
    const first = written(plan([row(2, { ...data, firstName: 'Muna' })]));

    expect(plan([row(2, data)], first)).toEqual(nothing);
  });

  it('does not take for them a sister who gives the same number', () => {
    const data = { ...nameOnly, phone: '20 123 456' };
    const first = written(plan([row(2, data)]));

    const { create, remarks } = plan([row(2, { ...data, firstName: 'Salma' })], first);

    expect(create).toMatchObject([{ firstName: 'Salma' }]);
    expect(remarks).toContainEqual({ code: 'absent-teachers', item: 'compte teacher-1' });
  });

  it('finds by name the ones entered by hand, when there is only one', () => {
    expect(plan([row(2, nameOnly)], [account('mouna')]).create).toEqual([]);

    const homonyms = plan([row(2, nameOnly)], [account('one'), account('two')]);
    expect(homonyms.create).toEqual([]);
    expect(codes(homonyms)).toEqual([
      'teacher-conflicts enseignant#2 (plusieurs comptes de ce nom)',
    ]);
  });

  it('gives them the address EducaKids did not have before', () => {
    const [known] = written(plan([row(2, { email: '' })]));
    const plans = plan([row(2)], known && [known]);

    expect(plans.update).toEqual([{ id: 'teacher-1', email: 'mouna.essaifam@example.tn' }]);
    expect(plans.remarks).toEqual([]);
  });

  it('does not change the address of an account that works', () => {
    const known = account('mouna', { email: 'mouna@example.tn' });

    expect(plan([row(2)], [known]).update).toEqual([
      { id: 'mouna', externalRef: expect.stringMatching(/^ek-teacher-v2-/) },
    ]);
  });

  it('leaves closed the account the school closed', () => {
    const [known] = written(plan([row(2, { email: '' })]));
    const plans = plan([row(2)], known && [{ ...known, isClosed: true }]);

    expect(plans).toMatchObject({ create: [], update: [] });
    expect(codes(plans)).toEqual(['closed-teachers enseignant#2']);
  });

  it('says who is no longer in the export', () => {
    const first = written(plan([row(2)]));

    expect(codes(plan([], [...first, account('by-hand')]))).toEqual([
      'absent-teachers compte teacher-1',
    ]);
  });
});
