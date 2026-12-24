import { InstallmentStatus, InvoiceStatus, Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { duesOf, type InstalmentFacts, type InstalmentRank, oldestFirst } from './instalment-dues';

const { CANCELLED, PAID, PARTIAL, PENDING } = InvoiceStatus;

const instalment = (
  id: string,
  amount: number,
  facts: Partial<InstalmentFacts & InstalmentRank> = {},
) => ({
  id,
  label: id,
  dueDate: new Date('2026-10-05'),
  createdAt: new Date('2026-09-01'),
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
        instalment('december', 200, { ...onInvoice, dueDate: new Date('2026-12-05') }),
        instalment('october', 200, { ...onInvoice, dueDate: new Date('2026-10-05') }),
        instalment('november', 200, { ...onInvoice, dueDate: new Date('2026-11-05') }),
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

describe('The order of the instalments', () => {
  /** The same labels, once these instalments are in order. */
  const inOrder = (...instalments: Partial<InstalmentRank>[]) =>
    instalments
      .map((each, index) => instalment(`${index}`, 100, each))
      .sort(oldestFirst)
      .map(({ label }) => label);

  it.each([
    ['fr', 'Avance', 'Tranche'],
    ['en', 'Advance', 'Instalment'],
    ['es', 'Anticipo', 'Plazo'],
    ['ar', 'تسبقة', 'القسط'],
  ])('starts with the advance and counts beyond nine, on one day (%s)', (_, advance, part) => {
    expect(
      inOrder(
        { label: `${part} 10` },
        { label: `${part} 2` },
        { label: advance },
        { label: `${part} 1` },
      ),
    ).toEqual([advance, `${part} 1`, `${part} 2`, `${part} 10`]);
  });

  it('puts what was added to the fee later after the rest of its day', () => {
    expect(
      inOrder({ label: 'Complément', createdAt: new Date('2026-11-02') }, { label: 'Tranche 3' }),
    ).toEqual(['Tranche 3', 'Complément']);
  });

  it('looks at the day before anything else', () => {
    expect(
      inOrder({ label: 'Tranche 1', dueDate: new Date('2027-01-05') }, { label: 'Tranche 2' }),
    ).toEqual(['Tranche 2', 'Tranche 1']);
  });
});
