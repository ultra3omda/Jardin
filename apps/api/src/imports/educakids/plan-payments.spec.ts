import { describe, expect, it } from 'vitest';

import type { AttachedPayment } from './attach-payments';
import type { PaymentFile, PaymentRow } from './payment-rows';
import { type PaymentsPlan, planPayments } from './plan-payments';
import type { KnownPayment } from './school-snapshot';

const row = (line: number, data: Partial<PaymentRow> = {}): PaymentRow => ({
  ref: `cash#${line}`,
  method: 'cash',
  name: 'Sami Testfam',
  level: '3 ans',
  className: 'Les Essais',
  fee: 'Scolarité',
  month: 'February',
  millimes: 150_000,
  day: '2026-02-11',
  paidOn: '2026-02-11',
  dueOn: '2026-02-11',
  chequeNumber: null,
  bank: null,
  ...data,
});

const cheque = (line: number, data: Partial<PaymentRow> = {}): PaymentRow =>
  row(line, {
    ref: `cheque#${line}`,
    method: 'cheque',
    day: '2026-03-05',
    paidOn: '2025-10-05',
    dueOn: '2026-03-05',
    chequeNumber: '0001234',
    bank: 'BANQUE ESSAI',
    ...data,
  });

/** What the first import wrote for a row: a title in English, no line, the day of the import. */
const legacy = (invoiceId: string, data: Partial<KnownPayment> = {}): KnownPayment => ({
  invoiceId,
  ref: 'ek-pay-cash-0',
  pupilId: 'pupil-1',
  title: 'Scolarité — February',
  millimes: 150_000,
  status: 'PAID',
  paidOn: '2026-02-11',
  dueOn: '2026-02-11',
  issuedOn: '2026-06-13',
  hasLine: false,
  settlements: [{ id: `settlement-${invoiceId}`, paidOn: '2026-02-11', notes: null }],
  ...data,
});

function plan(rows: PaymentRow[], known: KnownPayment[] = [], unread: PaymentRow[] = []) {
  const attached = rows.map(
    (item): AttachedPayment => ({
      row: item,
      pupilId: 'pupil-1',
      isOtherClass: item.className === 'Les Grands',
    }),
  );
  const files = (['cash', 'cheque'] as const).map(
    (method): PaymentFile => ({
      method,
      rows: [...rows, ...unread].filter((item) => item.method === method),
      unreadable: [],
      totals: [],
    }),
  );
  let created = 0;
  return planPayments({
    attached,
    files,
    known,
    today: '2026-12-23',
    newId: () => `new-${++created}`,
  });
}

/** The invoices a plan writes, as the next import finds them. */
const written = ({ create }: PaymentsPlan): KnownPayment[] =>
  create.map((payment) => ({
    invoiceId: payment.invoiceId,
    ref: payment.externalRef,
    pupilId: payment.pupilId,
    title: payment.title,
    millimes: payment.millimes,
    status: 'PAID',
    paidOn: payment.settlement.paidOn,
    dueOn: payment.dueOn,
    issuedOn: payment.settlement.paidOn,
    hasLine: true,
    settlements: [
      {
        id: `settlement-${payment.invoiceId}`,
        paidOn: payment.settlement.paidOn,
        notes: payment.settlement.notes,
      },
    ],
  }));

const codes = ({ remarks }: PaymentsPlan) => remarks.map(({ code, item }) => `${code} ${item}`);
const nothing = { create: [], repair: [], remarks: [] };

describe('planPayments, for new payments', () => {
  it('writes a paid invoice, dated from the day of the payment', () => {
    expect(plan([row(2)]).create).toEqual([
      {
        invoiceId: 'new-1',
        externalRef: expect.stringMatching(/^ek-pay-v2-cash-[0-9a-f]{32}-1$/),
        pupilId: 'pupil-1',
        title: 'Scolarité — février',
        millimes: 150_000,
        dueOn: '2026-02-11',
        settlement: { method: 'cash', paidOn: '2026-02-11', reference: null, notes: null },
      },
    ]);
  });

  it('keeps the two dates, the number and the bank of a cheque', () => {
    const plans = plan([cheque(2)]);

    expect(plans.create).toMatchObject([
      {
        dueOn: '2026-03-05',
        settlement: {
          method: 'cheque',
          paidOn: '2025-10-05',
          reference: '0001234',
          notes: 'BANQUE ESSAI, échéance le 05/03/2026',
        },
      },
    ]);
    expect(plans.remarks).toEqual([]);
  });

  it('lists the cheques still to be cashed', () => {
    const plans = plan([cheque(2, { day: '2027-01-05', dueOn: '2027-01-05' })]);

    expect(codes(plans)).toEqual(['post-dated-cheques cheque#2 150.000 TND']);
  });

  it('writes twice what was paid twice, and points at it', () => {
    const plans = plan([row(2), row(9)]);

    expect(new Set(plans.create.map(({ externalRef }) => externalRef)).size).toBe(2);
    expect(codes(plans)).toEqual([
      'identical-payments cash#2 150.000 TND',
      'identical-payments cash#9 150.000 TND',
    ]);
  });

  it('points at a payment whose pupil has changed class', () => {
    expect(codes(plan([row(2, { className: 'Les Grands' })]))).toEqual([
      'other-class-payments cash#2 150.000 TND',
    ]);
  });
});

describe('planPayments, importing again', () => {
  const FIRST = [row(2), row(3, { month: 'March' }), row(4, { month: 'March' }), cheque(5)];

  it('writes nothing for the same export', () => {
    expect(plan(FIRST, written(plan(FIRST)))).toEqual(nothing);
  });

  it('writes only what is new, wherever it was added', () => {
    const paid = row(2, { month: 'November', day: '2026-11-03', paidOn: '2026-11-03' });
    const again = plan([paid, ...[...FIRST].reverse()], written(plan(FIRST)));

    expect(again.create.map(({ title }) => title)).toEqual(['Scolarité — novembre']);
    expect(again).toMatchObject({ repair: [], remarks: [] });
  });

  it('writes the second of two payments that nothing tells apart', () => {
    const [known] = written(plan([row(2)]));
    const again = plan([row(2), row(3)], known && [known]);

    expect(again.create.map(({ externalRef }) => externalRef.slice(-2))).toEqual(['-2']);
  });

  it('does not write again a payment the school cancelled', () => {
    const cancelled = written(plan([row(2)])).map((payment) => ({
      ...payment,
      status: 'CANCELLED' as const,
    }));

    expect(plan([row(2)], cancelled)).toEqual(nothing);
  });

  it('says which payments are gone from the export, and which are out of its reach', () => {
    const known = written(plan([row(2), row(3, { month: 'March' }), cheque(4)]));
    const [february, march] = known.map(({ invoiceId }) => invoiceId);
    const around = [
      row(2, { day: '2026-01-10', fee: 'Cantine' }),
      row(3, { day: '2026-03-10', fee: 'Cantine' }),
    ];

    expect(codes(plan(around, known.slice(0, 2)))).toEqual([
      `vanished-payments facture ${february} 150.000 TND`,
      `vanished-payments facture ${march} 150.000 TND`,
    ]);
    expect(codes(plan([around[1]!], known.slice(0, 1)))).toEqual([
      `earlier-payments facture ${february} 150.000 TND`,
    ]);
    // A cancelled one is where it should be.
    const cancelled = known.map((payment) => ({ ...payment, status: 'CANCELLED' as const }));
    expect(codes(plan(around, cancelled))).toEqual([]);
  });

  it('measures the reach of an export on all its rows, the ones without a pupil included', () => {
    const known = written(plan([row(2)]));
    const around = [row(3, { day: '2026-01-10' }), row(4, { day: '2026-03-10' })];

    expect(plan([], known, around).remarks.map(({ code }) => code)).toEqual(['vanished-payments']);
  });
});

describe('planPayments, for what the first import wrote', () => {
  it('recognises it by its content, whatever its number, and completes it', () => {
    const { create, repair, remarks } = plan([row(40)], [legacy('old', { ref: 'ek-pay-cash-7' })]);

    expect(create).toEqual([]);
    expect(remarks).toEqual([]);
    expect(repair).toEqual([
      {
        invoiceId: 'old',
        method: 'cash',
        millimes: 150_000,
        invoice: {
          externalRef: expect.stringMatching(/^ek-pay-v2-cash-[0-9a-f]{32}-1$/),
          title: 'Scolarité — février',
          createdOn: '2026-02-11',
        },
        isLineMissing: true,
        settlement: null,
      },
    ]);
  });

  it('writes the payment an interrupted import left out', () => {
    const { repair } = plan([row(2)], [legacy('old', { settlements: [] })]);

    expect(repair[0]?.settlement).toEqual({
      kind: 'missing',
      method: 'cash',
      paidOn: '2026-02-11',
      reference: null,
      notes: null,
    });
  });

  it('does not make up a payment for an invoice that is no longer paid', () => {
    const { repair } = plan([row(2)], [legacy('old', { settlements: [], status: 'PENDING' })]);

    expect(repair[0]?.settlement).toBeNull();
  });

  it('gives a cheque back the day it was received, and its bank', () => {
    const onItsDate = { ref: 'ek-pay-cheque-0', paidOn: '2026-03-05', dueOn: '2026-03-05' };
    const settlements = [{ id: 'settlement', paidOn: '2026-03-05', notes: null }];
    const [repair] = plan([cheque(2)], [legacy('old', { ...onItsDate, settlements })]).repair;

    expect(repair?.invoice).toMatchObject({ paidOn: '2025-10-05', createdOn: '2025-10-05' });
    expect(repair?.settlement).toEqual({
      kind: 'incomplete',
      id: 'settlement',
      paidOn: '2025-10-05',
      notes: 'BANQUE ESSAI, échéance le 05/03/2026',
    });
  });

  it('gives its bank to a cheque received on its own date', () => {
    const [repair] = plan(
      [cheque(2, { day: '2026-02-11', paidOn: '2026-02-11', dueOn: '2026-02-11' })],
      [legacy('old', { ref: 'ek-pay-cheque-0' })],
    ).repair;

    expect(repair?.invoice.paidOn).toBeUndefined();
    expect(repair?.settlement).toMatchObject({
      paidOn: '2026-02-11',
      notes: 'BANQUE ESSAI, échéance le 11/02/2026',
    });
  });

  it('leaves the dates and the notes the school corrected', () => {
    const corrected = legacy('old', {
      ref: 'ek-pay-cheque-0',
      paidOn: '2026-03-05',
      dueOn: '2026-03-05',
      settlements: [{ id: 'settlement', paidOn: '2025-10-09', notes: 'Vu avec la banque' }],
    });
    const [repair] = plan([cheque(2)], [corrected]).repair;

    expect(repair?.invoice.paidOn).toBeUndefined();
    expect(repair?.settlement).toBeNull();
  });

  it('is not repaired twice', () => {
    const first = plan([row(2)], [legacy('old')]).repair[0];
    const repaired = legacy('old', {
      ref: first?.invoice.externalRef,
      title: first?.invoice.title,
      issuedOn: '2026-02-11',
      hasLine: true,
    });

    expect(plan([row(2)], [repaired])).toEqual(nothing);
  });

  it('keeps the double it made apart from the real one', () => {
    const plans = plan([row(2)], [legacy('one'), legacy('two', { ref: 'ek-pay-cash-1' })]);

    expect(plans.repair.map(({ invoiceId }) => invoiceId)).toEqual(['one']);
    expect(codes(plans)).toEqual(['vanished-payments facture two 150.000 TND']);
  });
});
