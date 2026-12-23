import { describe, expect, it } from 'vitest';

import type { Cell } from './cells';
import type { EducakidsExport, ExportedPupil } from './export-files';
import { readPaymentFiles } from './payment-rows';
import { buildPlan, type ImportPlan, type PlanContext } from './plan';
import type { KnownPupil, SchoolSnapshot } from './school-snapshot';

const pupil = (ekId: string, name: string, data: Partial<ExportedPupil> = {}): ExportedPupil => ({
  line: Number(ekId),
  ekId,
  groupId: '710',
  groupLabel: 'Jardin 3 ans: Les Essais',
  name,
  birthDate: '2021-03-04',
  phone: '20123456',
  sex: 'M',
  ...data,
});

const cash = (name: string, amount: Cell, day = '11/02/2026') => ({
  'Espece null   null': name,
  col1: 'Jardin 3 ans',
  col2: 'Les Essais',
  col3: amount,
  col4: 'Scolarité',
  col5: 'February',
  col7: day,
});

const EMPTY_SCHOOL: SchoolSnapshot = {
  tenantId: 'school',
  classes: [],
  pupils: [],
  parents: [],
  teachers: [],
  otherAddresses: new Set(),
  closedAccess: new Set(),
  payments: [],
};

const former: KnownPupil = {
  id: 'pupil-99',
  ekId: '99',
  firstName: 'Lina',
  lastName: 'Autrefam',
  dateOfBirth: '2020-01-01',
  sex: 'F',
  classId: null,
  classroom: '',
  classYear: null,
  parentEmail: '',
  hasLeft: true,
  parentIds: [],
  editedFields: new Set(),
};

function plan(
  content: Partial<EducakidsExport>,
  school: Partial<SchoolSnapshot> = {},
  context: Partial<PlanContext> = {},
): ImportPlan {
  let created = 0;
  const today = '2026-12-23';
  const read = { manifest: null, pupils: [], teachers: [], cash: [], cheques: [], ...content };
  return buildPlan(
    read,
    { ...EMPTY_SCHOOL, ...school },
    {
      year: { schoolYear: '2026-2027', origin: 'today', isUnusual: false },
      files: readPaymentFiles(read, today),
      today,
      timeZone: 'Africa/Tunis',
      defaultSex: null,
      newId: () => `id-${++created}`,
      ...context,
    },
  );
}

describe('buildPlan', () => {
  it('ties together the class, the pupil, the parent and the payment', () => {
    const { groups, pupils, families, payments } = plan({
      pupils: [pupil('101', 'Testfam Sami')],
      cash: [cash('Sami Testfam', '150,000')],
    });

    const [schoolClass] = groups.create;
    const [child] = pupils.create;
    expect(child).toMatchObject({ classId: schoolClass?.id, classroom: 'Les Essais' });
    expect(families.links).toMatchObject([
      { parentId: families.create[0]?.id, pupilId: child?.id },
    ]);
    expect(payments.create).toMatchObject([{ pupilId: child?.id, millimes: 150_000 }]);
  });

  it('finds where a first name starts in the payments', () => {
    const { pupils } = plan({
      pupils: [pupil('101', 'Testfam Mohamed Amine')],
      cash: [cash('Mohamed Amine Testfam', 150)],
    });

    expect(pupils.create).toMatchObject([{ firstName: 'Mohamed Amine', lastName: 'Testfam' }]);
  });

  it('gives a pupil who left EducaKids the payments they made before', () => {
    const { payments, remarks } = plan({ cash: [cash('Lina Autrefam', 80)] }, { pupils: [former] });

    expect(payments.create).toMatchObject([{ pupilId: 'pupil-99' }]);
    expect(remarks.map(({ code }) => code)).not.toContain('unmatched-payments');
  });

  it('gives a pupil the school entered by hand the payments EducaKids has for them', () => {
    const byHand = { ...former, id: 'by-hand', ekId: null, hasLeft: false };
    const { payments, remarks } = plan({ cash: [cash('Lina Autrefam', 80)] }, { pupils: [byHand] });

    expect(payments.create).toMatchObject([{ pupilId: 'by-hand' }]);
    expect(remarks.map(({ code }) => code)).not.toContain('unmatched-payments');
  });

  it('does not choose between a pupil of the export and a namesake entered by hand', () => {
    const namesake = {
      ...former,
      id: 'by-hand',
      ekId: null,
      hasLeft: false,
      firstName: 'Sami',
      lastName: 'Testfam',
    };
    const content = { pupils: [pupil('101', 'Testfam Sami')], cash: [cash('Sami Testfam', 80)] };
    const elsewhere = { ...cash('Sami Testfam', 80), col2: 'Les Grands' };

    expect(plan(content, { pupils: [namesake] }).payments.create).toHaveLength(1);
    const { payments, remarks } = plan({ ...content, cash: [elsewhere] }, { pupils: [namesake] });
    expect(payments.create).toEqual([]);
    expect(remarks.map(({ item }) => item)).toContain(
      'cash#2 80.000 TND (élève#101 ou fiche by-hand)',
    );
  });

  it('does not take for two pupils the one who is in two groups', () => {
    const { payments } = plan({
      pupils: [pupil('101', 'Testfam Sami'), pupil('101', 'Testfam Sami', { groupId: '711' })],
      cash: [cash('Sami Testfam', 150)],
    });

    expect(payments.create).toHaveLength(1);
  });

  it('counts the money of a file, whatever becomes of it', () => {
    const content = {
      pupils: [pupil('101', 'Testfam Sami')],
      cash: [cash('Sami Testfam', '1 250,500'), cash('Inconnu Fantome', 80), cash('Sami', 'abc')],
    };

    expect(plan(content).sums).toEqual([
      {
        method: 'cash',
        read: { count: 2, millimes: 1_330_500 },
        created: { count: 1, millimes: 1_250_500 },
        unmatched: { count: 1, millimes: 80_000 },
        repaired: 0,
      },
      {
        method: 'cheque',
        read: { count: 0, millimes: 0 },
        created: { count: 0, millimes: 0 },
        unmatched: { count: 0, millimes: 0 },
        repaired: 0,
      },
    ]);
  });

  it('gathers the remarks of every part, and those on the school', () => {
    const { remarks } = plan(
      { cash: [cash('Inconnu Fantome', 80)] },
      {},
      {
        timeZone: 'Europe/Paris',
        year: { schoolYear: '2025-2026', origin: 'given', isUnusual: true },
      },
    );

    expect(remarks.map(({ code, item }) => `${code} ${item}`)).toEqual([
      'unverified-export manifest.json absent',
      'unmatched-payments cash#2 80.000 TND (aucun élève de ce nom)',
      'time-zone Europe/Paris',
      'other-year 2025-2026',
    ]);
  });
});
