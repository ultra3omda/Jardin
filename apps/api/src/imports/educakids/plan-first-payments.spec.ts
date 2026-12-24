import { describe, expect, it } from 'vitest';

import {
  cheque,
  codes,
  legacy,
  nothing,
  plan,
  row,
} from '../../../test/support/educakids-payments';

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
