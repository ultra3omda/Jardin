/**
 * What an invoice is today is written twice: `invoiceStateOf` says it of each invoice that is
 * read, and the database reads the same rule for the filters of the list (`invoice-queries.ts`)
 * and for the totals (`invoice-figures.ts`). Both are asked about the same invoices, drawn at
 * random among all that a school may hold.
 */
import { randomInt } from 'node:crypto';

import { isoDateIn } from '@ecole-saas/shared';
import { InvoiceStatus, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { InvoiceResponseDto } from '../src/billing/dto/billing.dto';
import { InvoiceFilter } from '../src/billing/dto/invoice-query.dto';
import { addInvoice } from './support/invoice-rows';
import { type Account, SchoolHarness } from './support/school-harness';

/** Already the next day there for more than half of the day of the server. */
const FURTHEST_EAST = 'Pacific/Kiritimati';
/** They hold in one page of the list. */
const DRAWN = 100;
const HIGHEST = 3_000_000;
const DAY_MS = 86_400_000;

const oneOf = <T>(...choices: T[]): T => choices[randomInt(choices.length)]!;

/** In millimes: nothing, a part of what it comes to, or all of it in one or two payments. */
function drawPayments(amount: number): number[] {
  if (amount === 0) return [];
  const part = randomInt(amount);
  return oneOf([], [part], [part, amount - part]).filter((paid) => paid > 0);
}

/** What is stored: late in the older rows, paid by hand, cancelled with or without its payments. */
function drawStatus(amount: number, received: number): InvoiceStatus {
  const { CANCELLED, OVERDUE, PAID, PARTIAL, PENDING } = InvoiceStatus;
  if (amount === 0) return oneOf(PAID, PENDING, OVERDUE, CANCELLED);
  if (received === amount) return oneOf(PAID, PAID, PAID, CANCELLED);
  const current = received > 0 ? PARTIAL : PENDING;
  return oneOf(current, current, current, OVERDUE, PAID, CANCELLED);
}

/** Any invoice, due around today, at midnight or, in the older rows, later in the day. */
function drawInvoice(today: string) {
  const amount = oneOf(0, 1, ...Array.from({ length: 8 }, () => randomInt(1, HIGHEST)));
  const payments = drawPayments(amount);
  const received = payments.reduce((sum, part) => sum + part, 0);
  const status = drawStatus(amount, received);
  const day = new Date(Date.parse(today) + randomInt(-2, 3) * DAY_MS).toISOString().slice(0, 10);
  const facts = {
    status,
    amount: amount / 1000,
    paid: payments.map((part) => part / 1000),
    dueOn: oneOf(day, `${day}T22:30:00.000Z`),
  };
  // A failure says which invoices the two do not agree on.
  return { ...facts, title: JSON.stringify(facts) };
}

/** Under which filters an invoice belongs, from what its own answer says. */
const SHOWS: Record<InvoiceFilter, (invoice: InvoiceResponseDto) => boolean> = {
  PENDING: ({ status, isOverdue }) => status === 'PENDING' && !isOverdue,
  PARTIAL: ({ status }) => status === 'PARTIAL',
  PAID: ({ status }) => status === 'PAID',
  OVERDUE: ({ isOverdue }) => isOverdue,
  CANCELLED: ({ status }) => status === 'CANCELLED',
  UNPAID: ({ balance }) => balance > 0,
};

/** To the millime, whatever the order of the additions. */
const sumOf = (invoices: InvoiceResponseDto[], of: 'amount' | 'paidAmount' | 'balance'): number =>
  invoices.reduce((sum, invoice) => sum + Math.round(invoice[of] * 1000), 0) / 1000;

describe('The state of an invoice, read by the code and by the database (e2e)', () => {
  let harness: SchoolHarness;
  let director: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('invoice-one-rule');
    const school = await harness.openSchool({ timezone: FURTHEST_EAST });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    const today = isoDateIn(FURTHEST_EAST);
    for (let drawn = 0; drawn < DRAWN; drawn += 1) {
      await addInvoice(harness, school, drawInvoice(today));
    }
  });

  afterAll(async () => {
    await harness?.stop();
  });

  const read = async (path: string) => (await harness.as(director).get(path).expect(200)).body;
  const list = async (query = ''): Promise<InvoiceResponseDto[]> =>
    (await read(`/api/billing/invoices?pageSize=${DRAWN}${query}`)).items;
  const titles = (invoices: InvoiceResponseDto[]) => invoices.map(({ title }) => title).sort();

  it.each(Object.values(InvoiceFilter))('is the same in the list of %s', async (filter) => {
    const everyOne = await list();
    expect(everyOne).toHaveLength(DRAWN);

    expect(titles(await list(`&status=${filter}`))).toEqual(titles(everyOne.filter(SHOWS[filter])));
  });

  it('adds up to the same totals, to the millime', async () => {
    const everyOne = await list();
    const standing = everyOne.filter((invoice) => !SHOWS.CANCELLED(invoice));
    const late = everyOne.filter(SHOWS.OVERDUE);
    const awaited = everyOne.filter((invoice) => SHOWS.UNPAID(invoice) && !invoice.isOverdue);

    expect(await read('/api/billing/stats')).toEqual({
      totalBilled: sumOf(standing, 'amount'),
      totalPaid: sumOf(standing, 'paidAmount'),
      totalPending: sumOf(awaited, 'balance'),
      totalOverdue: sumOf(late, 'balance'),
      pendingCount: awaited.length,
      overdueCount: late.length,
    });
    expect(await read('/api/dashboard/overview')).toMatchObject({
      pendingPayments: awaited.length + late.length,
      amountDue: sumOf([...awaited, ...late], 'balance'),
      overduePayments: late.length,
      overdueAmount: sumOf(late, 'balance'),
    });
  });
});
