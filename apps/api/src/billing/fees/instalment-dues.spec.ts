import { InstallmentStatus, InvoiceStatus, Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { duesOf, type InstalmentFacts } from './instalment-dues';

const { CANCELLED, PAID, PARTIAL, PENDING } = InvoiceStatus;

const instalment = (id: string, amount: number, facts: Partial<InstalmentFacts> = {}) => ({
  id,
  amount: new Prisma.Decimal(amount),
  status: InstallmentStatus.PENDING,
  invoiceId: null,
  ...facts,
});

/** A school with these instalments, and these invoices: `[state, ...what was received]`. */
async function duesAmong(
  instalments: InstalmentFacts[],
  invoices: Record<string, [InvoiceStatus, ...number[]]> = {},
) {
  const db = {
    feeInstallment: { findMany: async () => instalments.filter((each) => each.invoiceId) },
    invoice: {
      findMany: async () =>
        Object.entries(invoices)
          .filter(([, [status]]) => status !== CANCELLED)
          .map(([id, [status, ...received]]) => ({
            id,
            status,
            payments: received.map((amount) => ({ amount: new Prisma.Decimal(amount) })),
          })),
    },
  } as unknown as Parameters<typeof duesOf>[0];
  const dues = await duesOf(db, 'school', instalments);
  return Object.fromEntries(
    [...dues].map(([id, { left, ...due }]) => [id, { ...due, left: left.toNumber() }]),
  );
}

describe('What is left to pay on an instalment', () => {
  it('is the whole of it until it is invoiced', async () => {
    expect(await duesAmong([instalment('one', 300)])).toEqual({
      one: { invoiceId: null, left: 300, isFree: true },
    });
  });

  it('stays the same once it is invoiced', async () => {
    const dues = await duesAmong([instalment('one', 300, { invoiceId: 'a' })], { a: [PENDING] });

    expect(dues).toEqual({ one: { invoiceId: 'a', left: 300, isFree: false } });
  });

  it('goes down with what was received on the invoice', async () => {
    const dues = await duesAmong([instalment('one', 300, { invoiceId: 'a' })], {
      a: [PARTIAL, 100, 50.5],
    });

    expect(dues.one).toMatchObject({ left: 149.5 });
  });

  it('is settled from the oldest to the latest when an invoice holds several', async () => {
    const onInvoice = { invoiceId: 'a' };
    const dues = await duesAmong(
      [
        instalment('october', 200, onInvoice),
        instalment('november', 200, onInvoice),
        instalment('december', 200, onInvoice),
      ],
      { a: [PARTIAL, 250.001] },
    );

    expect(dues).toMatchObject({
      october: { left: 0 },
      november: { left: 149.999 },
      december: { left: 200 },
    });
  });

  it('is nothing on a settled invoice, even one marked paid without a payment', async () => {
    const dues = await duesAmong([instalment('one', 300, { invoiceId: 'a' })], { a: [PAID] });

    expect(dues).toEqual({ one: { invoiceId: 'a', left: 0, isFree: false } });
  });

  it('is nothing on a paid instalment', async () => {
    const paid = instalment('one', 300, { status: InstallmentStatus.PAID });

    expect(await duesAmong([paid])).toEqual({ one: { invoiceId: null, left: 0, isFree: false } });
  });

  it('is the whole of it again when the invoice was cancelled', async () => {
    const dues = await duesAmong([instalment('one', 300, { invoiceId: 'a' })], { a: [CANCELLED] });

    expect(dues).toEqual({ one: { invoiceId: null, left: 300, isFree: true } });
  });
});
