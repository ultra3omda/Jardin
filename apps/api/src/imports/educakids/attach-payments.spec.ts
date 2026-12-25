import { describe, expect, it } from 'vitest';

import { attachPayments } from './attach-payments';
import type { PaymentRow } from './payment-rows';

const row = (ref: string, data: Partial<PaymentRow> = {}): PaymentRow => ({
  ref,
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

const SAMI = {
  ref: 'élève#101',
  pupilId: 'pupil-101',
  name: 'Testfam Sami',
  level: '3 ans',
  className: 'Les Essais',
  isSpare: false,
};
/** Left out of the import. */
const LINA = { ...SAMI, ref: 'élève#102', pupilId: null, name: 'Autrefam Lina' };
const twin = (ref: string) => ({ ...SAMI, ref, pupilId: ref, name: 'Doublefam Adam' });

const attach = (rows: PaymentRow[]) =>
  attachPayments(rows, [SAMI, LINA, twin('élève#201'), twin('élève#202')], []);

describe('attachPayments', () => {
  it('ties each payment to the file of its pupil', () => {
    const paid = row('cash#2');
    const elsewhere = row('cash#3', { className: 'Les Grands' });

    expect(attach([paid, elsewhere])).toEqual({
      attached: [
        { row: paid, pupilId: 'pupil-101', isOtherClass: false },
        { row: elsewhere, pupilId: 'pupil-101', isOtherClass: true },
      ],
      unmatched: [],
      remarks: [],
    });
  });

  it('writes down every other one with its line and its amount, never a name', () => {
    const rows = [
      row('cash#4', { name: 'Inconnu Fantome' }),
      row('cash#5', { name: 'Adam Doublefam', millimes: 80_500 }),
      row('cheque#6', { name: 'Lina Autrefam' }),
    ];
    const { attached, unmatched, remarks } = attach(rows);

    expect(attached).toEqual([]);
    expect(unmatched).toEqual(rows);
    expect(remarks).toEqual([
      { code: 'unmatched-payments', item: 'cash#4 150.000 TND (aucun élève de ce nom)' },
      { code: 'unmatched-payments', item: 'cash#5 80.500 TND (élève#201 ou élève#202)' },
      { code: 'unmatched-payments', item: 'cheque#6 150.000 TND (élève#102, non importé)' },
    ]);
  });
});
