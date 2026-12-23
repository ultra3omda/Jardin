import { describe, expect, it } from 'vitest';

import {
  cheque,
  codes,
  nothing,
  plan,
  row,
  written,
} from '../../../test/support/educakids-payments';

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
