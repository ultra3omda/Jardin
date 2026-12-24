import { InvoiceStatus, Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { type InvoiceFacts, invoiceStateOf, statusFromPayments } from './invoice-state';

const DUE = '2026-10-05';
const THE_DAY_AFTER = '2026-10-06';

const dec = (value: number | string) => new Prisma.Decimal(value);

function stateOf(
  { paid = [], ...facts }: Partial<Omit<InvoiceFacts, 'payments'>> & { paid?: number[] },
  today = DUE,
) {
  const { paidAmount, balance, ...state } = invoiceStateOf(
    {
      amount: dec(100),
      status: InvoiceStatus.PENDING,
      dueDate: new Date(DUE),
      payments: paid.map((amount) => ({ amount: dec(amount) })),
      ...facts,
    },
    today,
  );
  return { ...state, paidAmount: paidAmount.toNumber(), balance: balance.toNumber() };
}

describe('invoiceStateOf', () => {
  it('waits for everything until something is received', () => {
    expect(stateOf({})).toEqual({
      status: 'PENDING',
      paidAmount: 0,
      balance: 100,
      isOverdue: false,
    });
  });

  it('is late from the day after the due date, not on the day itself', () => {
    expect(stateOf({}, DUE).isOverdue).toBe(false);
    expect(stateOf({}, THE_DAY_AFTER).isOverdue).toBe(true);
  });

  it('reads the due date as a day, whatever the time an old row holds', () => {
    const dueDate = new Date('2026-10-05T22:30:00Z');
    expect(stateOf({ dueDate }, DUE).isOverdue).toBe(false);
    expect(stateOf({ dueDate }, THE_DAY_AFTER).isOverdue).toBe(true);
  });

  it('keeps "partly paid" when it is also late', () => {
    expect(stateOf({ paid: [40.5] }, THE_DAY_AFTER)).toEqual({
      status: 'PARTIAL',
      paidAmount: 40.5,
      balance: 59.5,
      isOverdue: true,
    });
  });

  it('is settled to the millime, and never late then', () => {
    expect(stateOf({ amount: dec('0.3'), paid: [0.1, 0.2] }, THE_DAY_AFTER)).toEqual({
      status: 'PAID',
      paidAmount: 0.3,
      balance: 0,
      isOverdue: false,
    });
    expect(stateOf({ paid: [99.999] })).toMatchObject({ status: 'PARTIAL', balance: 0.001 });
  });

  it('owes nothing when more was received than asked, as the past allowed', () => {
    expect(stateOf({ paid: [100, 20] })).toMatchObject({
      status: 'PAID',
      paidAmount: 120,
      balance: 0,
    });
  });

  it('counts as received an invoice marked paid without a payment', () => {
    expect(stateOf({ status: InvoiceStatus.PAID }, THE_DAY_AFTER)).toEqual({
      status: 'PAID',
      paidAmount: 100,
      balance: 0,
      isOverdue: false,
    });
  });

  it('claims nothing more on an invoice marked paid after a part of it was received', () => {
    expect(stateOf({ status: InvoiceStatus.PAID, paid: [40] })).toMatchObject({
      status: 'PAID',
      paidAmount: 40,
      balance: 0,
    });
  });

  it('does not take a stored "late" for the truth: the day says it', () => {
    expect(stateOf({ status: InvoiceStatus.OVERDUE }, DUE)).toMatchObject({
      status: 'PENDING',
      isOverdue: false,
    });
  });

  it('claims nothing on a cancelled invoice', () => {
    expect(stateOf({ status: InvoiceStatus.CANCELLED }, THE_DAY_AFTER)).toEqual({
      status: 'CANCELLED',
      paidAmount: 0,
      balance: 0,
      isOverdue: false,
    });
  });
});

describe('statusFromPayments', () => {
  it.each([
    [[], 'PENDING'],
    [[0.001], 'PARTIAL'],
    [[50, 49.999], 'PARTIAL'],
    [[50, 50], 'PAID'],
  ])('after %j on 100, the invoice is %s', (paid, expected) => {
    const payments = paid.map((amount) => ({ amount: dec(amount) }));
    expect(statusFromPayments(dec(100), payments)).toBe(expected);
  });
});
