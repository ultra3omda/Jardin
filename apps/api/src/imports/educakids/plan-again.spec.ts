import { describe, expect, it } from 'vitest';

import type { EducakidsExport, ExportedPupil } from './export-files';
import { readPaymentFiles } from './payment-rows';
import { buildPlan, type ImportPlan } from './plan';
import type { KnownPayment, KnownPupil, SchoolSnapshot } from './school-snapshot';

const TODAY = '2026-12-23';

const listed = (ekId: string, name: string, group = 'Jardin 3 ans: Les Essais'): ExportedPupil => ({
  line: Number(ekId),
  ekId,
  groupId: group,
  groupLabel: group,
  name,
  birthDate: '2021-03-04',
  phone: '',
  sex: 'M',
});

const paid = (name: string, level = 'Jardin 3 ans') => ({
  col0: name,
  col1: level,
  col2: 'Les Essais',
  col3: 150,
  col4: 'Scolarité',
  col5: 'February',
  col7: '2026-02-11Z',
});

const inKlasso = (id: string, data: Partial<KnownPupil> = {}): KnownPupil => ({
  id,
  ekId: id,
  firstName: 'Adam',
  lastName: 'Doublefam',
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

function plan(content: Partial<EducakidsExport>, school: Partial<SchoolSnapshot>): ImportPlan {
  let created = 0;
  const read = { manifest: null, pupils: [], teachers: [], cash: [], cheques: [], ...content };
  const empty = { classes: [], pupils: [], parents: [], teachers: [], payments: [] };
  const sets = { otherAddresses: new Set<string>(), closedAccess: new Set<string>() };
  return buildPlan(
    read,
    { tenantId: 'school', ...empty, ...sets, ...school },
    {
      year: { schoolYear: '2026-2027', origin: 'today', isUnusual: false },
      files: readPaymentFiles(read, TODAY),
      today: TODAY,
      timeZone: 'Africa/Tunis',
      defaultSex: null,
      newId: () => `id-${++created}`,
    },
  );
}

/** The invoices a plan writes, as the next import finds them. */
const written = ({ payments }: ImportPlan): KnownPayment[] =>
  payments.create.map(
    ({ invoiceId, externalRef, pupilId, title, millimes, dueOn, settlement }) => ({
      ...{ invoiceId, ref: externalRef, pupilId, title, millimes, dueOn },
      status: 'PAID',
      paidOn: settlement.paidOn,
      issuedOn: settlement.paidOn,
      hasLine: true,
      settlements: [{ id: invoiceId, paidOn: settlement.paidOn, notes: settlement.notes }],
    }),
  );

const aboutPayments = ({ remarks }: ImportPlan) =>
  remarks
    .filter(({ code }) => code.endsWith('-payments'))
    .map(({ code, item }) => `${code} ${item}`);

describe('buildPlan, for a payment Klasso already has', () => {
  it('leaves it to the child who left when a namesake comes in their group', () => {
    const cash = [paid('Adam Doublefam')];
    const pupils = [inKlasso('201', { hasLeft: true })];
    const payments = written(plan({ cash }, { pupils }));

    const again = plan({ pupils: [listed('240', 'Doublefam Adam')], cash }, { pupils, payments });

    expect(payments).toMatchObject([{ pupilId: '201' }]);
    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('still tells two namesakes apart once both have changed group', () => {
    const cash = [paid('Adam Doublefam'), paid('Adam Doublefam', 'Jardin 4 ans')];
    const pupils = [inKlasso('201'), inKlasso('202')];
    const before = [
      listed('201', 'Doublefam Adam'),
      listed('202', 'Doublefam Adam', 'Jardin 4 ans: Les Essais'),
    ];
    const payments = written(plan({ pupils: before, cash }, { pupils }));

    const after = [
      listed('201', 'Doublefam Adam', 'Jardin 4 ans: Les Moyens'),
      listed('202', 'Doublefam Adam', 'Jardin 5 ans: Les Grands'),
    ];
    const again = plan({ pupils: after, cash }, { pupils, payments });

    expect(payments.map(({ pupilId }) => pupilId)).toEqual(['201', '202']);
    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('gives each of two namesakes their own when they paid the same thing the same day', () => {
    const pupils = [inKlasso('201'), inKlasso('202')];
    const rows = [
      listed('201', 'Doublefam Adam'),
      listed('202', 'Doublefam Adam', 'Jardin 4 ans: Les Essais'),
    ];
    const first = [paid('Adam Doublefam')];
    const payments = written(plan({ pupils: rows, cash: first }, { pupils }));

    // The newest payment comes first, as in EducaKids.
    const cash = [paid('Adam Doublefam', 'Jardin 4 ans'), ...first];
    const again = plan({ pupils: rows, cash }, { pupils, payments });

    expect(payments.map(({ pupilId }) => pupilId)).toEqual(['201']);
    expect(again.payments.create.map(({ pupilId }) => pupilId)).toEqual(['202']);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('recognises it once the school has corrected the name of a child who left', () => {
    const cash = [paid('Adam Doublefam')];
    const payments = written(plan({ cash }, { pupils: [inKlasso('201')] }));

    const pupils = [inKlasso('201', { firstName: 'Adem', hasLeft: true })];
    const again = plan({ cash }, { pupils, payments });

    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('gives it to the right child once the school has cancelled it for their namesake', () => {
    const cash = [paid('Adam Doublefam')];
    const pupils = [inKlasso('201', { hasLeft: true })];
    const payments = written(plan({ cash }, { pupils })).map(
      (payment): KnownPayment => ({ ...payment, status: 'CANCELLED' }),
    );

    const again = plan({ pupils: [listed('240', 'Doublefam Adam')], cash }, { pupils, payments });

    expect(again.payments.create).toMatchObject([{ pupilId: again.pupils.create[0]?.id }]);
  });

  it('counts it for one line only', () => {
    const pupils = [inKlasso('201', { firstName: 'Adem' })];
    const payments = written(plan({ cash: [paid('Adem Doublefam')] }, { pupils }));

    const again = plan(
      { cash: [paid('Adem Doublefam'), paid('Adam Doublefam')] },
      { pupils, payments },
    );

    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([
      'unmatched-payments cash#3 150.000 TND (aucun élève de ce nom)',
    ]);
  });

  it('does not take for it the payment of a child with another name', () => {
    const pupils = [inKlasso('201', { lastName: 'Ben Doublefam' })];
    const payments = written(plan({ cash: [paid('Adam Ben Doublefam')] }, { pupils }));

    const again = plan({ cash: [paid('Lina Ben Autrefam')] }, { pupils, payments });

    expect(aboutPayments(again)).toEqual([
      'unmatched-payments cash#2 150.000 TND (aucun élève de ce nom)',
      expect.stringMatching(/^vanished-payments facture id-1 150\.000 TND$/),
    ]);
  });
});

describe('buildPlan, for a file the school opened by hand then closed', () => {
  const closed = inKlasso('by-hand', { ekId: null, hasLeft: true });

  it('gives it the payments of a name that nobody else has', () => {
    const { payments } = plan({ cash: [paid('Adam Doublefam')] }, { pupils: [closed] });

    expect(payments.create).toMatchObject([{ pupilId: 'by-hand' }]);
  });

  it('leaves it the payments it already has', () => {
    const cash = [paid('Adam Doublefam')];
    const payments = written(plan({ cash }, { pupils: [closed] }));

    const pupils = [listed('240', 'Doublefam Adam')];
    const again = plan({ pupils, cash }, { pupils: [closed], payments });

    expect(again.payments.create).toEqual([]);
    expect(aboutPayments(again)).toEqual([]);
  });

  it('leaves it out when EducaKids has a pupil of this name: it was a double', () => {
    const pupils = [listed('201', 'Doublefam Adam', 'Jardin 4 ans: Les Moyens')];
    const again = plan({ pupils, cash: [paid('Adam Doublefam')] }, { pupils: [closed] });

    expect(again.payments.create).toMatchObject([{ pupilId: again.pupils.create[0]?.id }]);
    expect(aboutPayments(again)).toEqual(['other-class-payments cash#2 150.000 TND']);
  });
});
