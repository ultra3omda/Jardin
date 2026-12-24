import { describe, expect, it } from 'vitest';

import { checkPaymentFile } from './payment-checks';
import type { PaymentFile, PaymentRow } from './payment-rows';

const row = (line: number, data: Partial<PaymentRow> = {}): PaymentRow => ({
  ref: `cheque#${line}`,
  method: 'cheque',
  name: 'Sami Testfam',
  level: '',
  className: '',
  fee: '',
  month: '',
  millimes: 100_000,
  day: '2026-02-11',
  paidOn: '2026-02-11',
  dueOn: '2026-02-11',
  chequeNumber: null,
  bank: null,
  ...data,
});

const file = (data: Partial<PaymentFile>): PaymentFile => ({
  method: 'cheque',
  rows: [],
  unreadable: [],
  totals: [],
  ...data,
});

describe('checkPaymentFile', () => {
  it('lists the rows it could not read, and why', () => {
    const unreadable = [{ ref: 'cheque#4', reason: 'montant illisible' }];

    expect(checkPaymentFile(file({ unreadable }))).toEqual([
      { code: 'unreadable-payments', item: 'cheque#4 (montant illisible)' },
    ]);
  });

  it('compares what it read with the total EducaKids gives', () => {
    const rows = [row(2), row(3, { millimes: 50_500 })];
    const total = (millimes: number | null) => ({ ref: 'cheque#4', total: millimes });

    expect(checkPaymentFile(file({ rows, totals: [total(150_500)] }))).toEqual([]);
    // One total for each part of the file, or an unreadable one: nothing to compare with.
    expect(checkPaymentFile(file({ rows, totals: [total(100_000), total(50_500)] }))).toEqual([]);
    expect(checkPaymentFile(file({ rows, totals: [total(null)] }))).toEqual([]);
    expect(checkPaymentFile(file({ rows, totals: [total(200_000)] }))).toEqual([
      {
        code: 'unverified-export',
        item: 'cheque#4 (total annoncé 200.000 TND, lignes lues 150.500 TND)',
      },
    ]);
  });

  it('says when the two dates of the cheques look exchanged', () => {
    const late = [2, 3].map((line) => row(line, { dueOn: '2025-10-05', paidOn: '2026-03-05' }));
    const postDated = [4, 5, 6].map((line) =>
      row(line, { dueOn: '2026-03-05', paidOn: '2025-10-05' }),
    );
    const usual = row(7, { dueOn: '2026-02-11', paidOn: '2026-02-20' });

    expect(checkPaymentFile(file({ rows: [...late, ...postDated, usual] }))).toEqual([]);
    expect(checkPaymentFile(file({ rows: [...late, usual] }))).toEqual([
      { code: 'cheque-dates', item: 'cheque#2' },
      { code: 'cheque-dates', item: 'cheque#3' },
    ]);
  });
});
