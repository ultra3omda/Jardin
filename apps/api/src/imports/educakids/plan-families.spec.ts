import { describe, expect, it } from 'vitest';

import { type FamiliesPlan, planFamilies } from './plan-families';
import type { PlannedPupil } from './plan-pupils';
import type { KnownAccount, KnownPupil } from './school-snapshot';

const PHONE = '20123456';
const LEGACY_ADDRESS = `parent-${PHONE}@import.klasso.tn`;

const file = (ekId: string, data: Partial<KnownPupil> = {}): KnownPupil => ({
  id: `pupil-${ekId}`,
  ekId,
  firstName: 'Sami',
  lastName: 'Testfam',
  dateOfBirth: '2021-03-04',
  sex: 'M',
  classId: null,
  classroom: '',
  classYear: null,
  parentEmail: '',
  hasLeft: false,
  parentIds: [],
  editedFields: new Set(),
  ...data,
});

const newPupil = (ekId: string, lastName = 'Testfam', phone = PHONE): PlannedPupil => ({
  id: `pupil-${ekId}`,
  ekId,
  lastName,
  phone,
  isNew: true,
  known: null,
});

const knownPupil = (known: KnownPupil, phone = PHONE): PlannedPupil => ({
  id: known.id,
  ekId: known.ekId ?? '',
  lastName: known.lastName,
  phone,
  isNew: false,
  known,
});

const account = (id: string, data: Partial<KnownAccount> = {}): KnownAccount => ({
  id,
  externalRef: null,
  firstName: 'Mouna',
  lastName: 'Testfam',
  email: `${id}@example.tn`,
  phone: '+216 20 123 456',
  isClosed: false,
  ...data,
});

/** An account of the first import: named after its phone. */
const legacyAccount = (id: string, phone = PHONE): KnownAccount =>
  account(id, {
    externalRef: `ek-parent-${phone}`,
    firstName: 'Parent',
    lastName: phone,
    email: `parent-${phone}@import.klasso.tn`,
    phone,
  });

interface School {
  parents?: KnownAccount[];
  /** The pupils of the school, those of the export included. */
  pupils?: KnownPupil[];
  closedAccess?: string[];
}

function plan(
  pupils: PlannedPupil[],
  { parents = [], pupils: files, closedAccess = [] }: School = {},
): FamiliesPlan {
  let created = 0;
  return planFamilies(
    pupils,
    {
      parents,
      pupils: files ?? pupils.flatMap(({ known }) => known ?? []),
      closedAccess: new Set(closedAccess),
    },
    () => `parent-${++created}`,
  );
}

const codes = ({ remarks }: FamiliesPlan) => remarks.map(({ code, item }) => `${code} ${item}`);
const links = (plans: FamiliesPlan) =>
  plans.links.map(({ parentId, pupilId }) => `${parentId} ${pupilId}`);

describe('planFamilies, for new pupils', () => {
  it('opens one account for two children of the same name and number', () => {
    const families = plan([
      newPupil('102', 'Testfam', '20 123 456'),
      newPupil('101', 'TESTFAM', '+216 20.123.456'),
    ]);

    expect(families.create).toEqual([
      {
        id: 'parent-1',
        externalRef: 'ek-parent-of-101',
        lastName: 'Testfam',
        email: 'parent-parent-1@import.invalid',
        phone: '+216 20 123 456',
      },
    ]);
    expect(families.links).toEqual([
      { parentId: 'parent-1', pupilId: 'pupil-102', email: 'parent-parent-1@import.invalid' },
      { parentId: 'parent-1', pupilId: 'pupil-101', email: 'parent-parent-1@import.invalid' },
    ]);
    expect(families.remarks).toEqual([]);
  });

  it.each(['', '00000000', '20 000 000', '12', 'Testfam'])(
    'brings nobody together with « %s »',
    (phone) => {
      const families = plan([newPupil('101', 'Testfam', phone), newPupil('102', 'Testfam', phone)]);

      expect(families).toMatchObject({ create: [], links: [] });
      expect(codes(families)).toEqual(['no-phone élève#101', 'no-phone élève#102']);
    },
  );

  it('keeps apart two families that share a number', () => {
    const families = plan([newPupil('101'), newPupil('102', 'Autrefam')]);

    expect(families.create.map(({ externalRef }) => externalRef)).toEqual([
      'ek-parent-of-101',
      'ek-parent-of-102',
    ]);
    expect(links(families)).toEqual(['parent-1 pupil-101', 'parent-2 pupil-102']);
    expect(codes(families)).toEqual(['shared-phones élève#101', 'shared-phones élève#102']);
  });

  it('gives them to the parent the school already has', () => {
    const families = plan([newPupil('101')], { parents: [account('mouna')] });

    expect(families.create).toEqual([]);
    expect(families.links).toEqual([
      { parentId: 'mouna', pupilId: 'pupil-101', email: 'mouna@example.tn' },
    ]);
  });

  it('does not give them to somebody else who has that number', () => {
    const families = plan([newPupil('101')], {
      parents: [account('mouna', { lastName: 'Autrefam' })],
    });

    expect(links(families)).toEqual(['parent-1 pupil-101']);
    expect(codes(families)).toEqual(['shared-phones élève#101']);
  });

  it('gives a newcomer the parent of their brother, whatever number the parent has now', () => {
    const brother = file('101', { parentIds: ['mouna'] });
    const families = plan([knownPupil(brother), newPupil('102')], {
      parents: [account('mouna', { phone: null })],
    });

    expect(links(families)).toEqual(['mouna pupil-102']);
  });

  it('prefers the account the school opened to the closed one it replaced', () => {
    const brother = file('101', { parentIds: ['imported', 'mouna'] });
    const families = plan([knownPupil(brother), newPupil('102')], {
      parents: [{ ...legacyAccount('imported'), isClosed: true }, account('mouna')],
    });

    expect(links(families)).toEqual(['mouna pupil-102']);
  });

  it('does not open again a family the school closed', () => {
    const brother = file('101', { hasLeft: true, parentIds: ['mouna'] });
    const families = plan([knownPupil(brother), newPupil('102')], {
      parents: [account('mouna', { isClosed: true })],
    });

    expect(families).toMatchObject({ create: [], links: [] });
    expect(codes(families)).toEqual(['closed-parents élève#102']);
  });
});

describe('planFamilies, for the accounts of the first import', () => {
  it('names them after the family, and finds them by their number', () => {
    const brother = file('101', { parentIds: ['imported'], parentEmail: LEGACY_ADDRESS });
    const families = plan([knownPupil(brother), newPupil('102')], {
      parents: [legacyAccount('imported')],
    });

    expect(families.create).toEqual([]);
    expect(families.links).toEqual([
      { parentId: 'imported', pupilId: 'pupil-102', email: LEGACY_ADDRESS },
    ]);
    expect(families.rename).toEqual([{ id: 'imported', lastName: 'Testfam' }]);
    expect(families.remarks).toEqual([]);
  });

  it('completes the one an interrupted import left without children', () => {
    const families = plan([newPupil('101'), newPupil('102', 'Autrefam')], {
      parents: [legacyAccount('imported')],
    });

    expect(links(families)).toEqual(['imported pupil-101', 'parent-1 pupil-102']);
    expect(families.rename).toEqual([{ id: 'imported', lastName: 'Testfam' }]);
  });

  it('gives nobody more to the one that already mixes two families, and points at it', () => {
    const files = [
      file('101', { parentIds: ['imported'] }),
      file('102', { parentIds: ['imported'], lastName: 'Autrefam' }),
    ];
    const families = plan([...files.map((known) => knownPupil(known)), newPupil('103')], {
      parents: [legacyAccount('imported')],
    });

    expect(links(families)).toEqual(['parent-1 pupil-103']);
    expect(families.rename).toEqual([]);
    expect(codes(families)).toEqual([
      'shared-phones élève#103',
      'parents-to-review compte imported',
    ]);
  });

  it('points at the one that a filler number gave two children, even of the same name', () => {
    const files = ['101', '102'].map((ekId) => file(ekId, { parentIds: ['imported'] }));
    const families = plan(
      files.map((known) => knownPupil(known, '00000000')),
      { parents: [legacyAccount('imported', '00000000')] },
    );

    expect(codes(families)).toEqual(['parents-to-review compte imported']);
  });

  it('leaves the name the school gave them', () => {
    const child = file('101', { parentIds: ['imported'] });
    const families = plan([knownPupil(child)], {
      parents: [{ ...legacyAccount('imported'), lastName: 'Testfam Mouna' }],
    });

    expect(families.rename).toEqual([]);
  });
});

describe('planFamilies, for pupils who are already there', () => {
  it('leaves a pupil who has a parent', () => {
    const child = file('101', { parentIds: ['mouna'] });
    const families = plan([knownPupil(child)], { parents: [account('mouna')] });

    expect(families).toEqual({ create: [], rename: [], links: [], remarks: [] });
  });

  it('says when the number is no longer that of the imported parent', () => {
    const child = file('101', { parentIds: ['parent'] });
    const imported = account('parent', { externalRef: 'ek-parent-of-101' });

    expect(codes(plan([knownPupil(child, '98 765 401')], { parents: [imported] }))).toEqual([
      'other-phones élève#101',
    ]);
    // A parent entered by the school never had the number of EducaKids.
    expect(
      codes(plan([knownPupil(child, '98 765 401')], { parents: [account('parent')] })),
    ).toEqual([]);
  });

  it.each([
    ['an access that was taken away', { closedAccess: ['pupil-101'] }, []],
    ['an account that was closed', { parents: [account('mouna', { isClosed: true })] }, ['mouna']],
  ])('does not open again %s', (_case, school, parentIds) => {
    const families = plan([knownPupil(file('101', { parentIds }))], school);

    expect(families).toMatchObject({ create: [], links: [] });
    expect(codes(families)).toEqual(['closed-parents élève#101']);
  });

  it('leaves to the school a pupil who has a real address and no account', () => {
    const child = file('101', { parentEmail: 'mouna@example.tn' });
    const families = plan([knownPupil(child)]);

    expect(families).toMatchObject({ create: [], links: [] });
    expect(codes(families)).toEqual(['contact-only élève#101']);
  });

  it.each(['', 'unknown-abc@import.klasso.tn'])(
    'opens the account that was missing for want of a number (« %s »)',
    (parentEmail) => {
      const families = plan([knownPupil(file('101', { parentEmail }))]);

      expect(links(families)).toEqual(['parent-1 pupil-101']);
    },
  );

  it('does nothing for a pupil who has left', () => {
    const families = plan([knownPupil(file('101', { hasLeft: true }), '')]);

    expect(families).toEqual({ create: [], rename: [], links: [], remarks: [] });
  });
});
