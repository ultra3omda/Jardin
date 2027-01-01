/**
 * The number of an invoice, on a real database: one series by school and calendar
 * year, in the order invoices are created, without a gap or a double.
 */
import { isoDateIn } from '@ecole-saas/shared';
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createInvoice } from '../src/billing/invoice-writer';
import { type Account, SchoolHarness } from './support/school-harness';

const AT_ONCE = 20;
const YEAR_LENGTH = 'YYYY'.length;
const INVOICE = {
  title: 'Scolarité octobre',
  dueDate: '2026-10-05',
  items: [{ label: 'Mensualité', quantity: 1, unitPrice: 150.5 }],
};

/**
 * The year on the clock of a school. Its invoices are numbered by it: in the last hour of
 * December in UTC, a school of Tunis is already in the next year, and the tests are not.
 */
const yearAt = ({ timezone }: Tenant): string => isoDateIn(timezone).slice(0, YEAR_LENGTH);

describe('The number of an invoice (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;

  const bill = async (by: Account): Promise<string> =>
    (await harness.as(by).post('/api/billing/invoices').send(INVOICE).expect(201)).body.number;

  /** An invoice written by another part of the API, in its own transaction. */
  const write = (tenantId: string, andThen: () => void = () => undefined) =>
    harness.prisma.$transaction(async (tx) => {
      const { number } = await createInvoice(tx, tenantId, {
        studentId: null,
        title: INVOICE.title,
        dueDate: new Date(INVOICE.dueDate),
        lines: INVOICE.items,
      });
      andThen();
      return number;
    });

  beforeAll(async () => {
    harness = await SchoolHarness.start('invoice-numbers');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await harness?.stop();
  });

  it('starts at 1 in each school and follows the order of the invoices', async () => {
    const neighbour = await harness.openSchool();
    const other = await harness.account(neighbour, UserRole.SCHOOL_ADMIN);

    expect(await bill(director)).toBe(`${yearAt(school)}-000001`);
    expect(await bill(director)).toBe(`${yearAt(school)}-000002`);
    expect(await bill(other)).toBe(`${yearAt(neighbour)}-000001`);
  });

  it('gives twenty numbers in a row to twenty invoices created at the same moment', async () => {
    const numbers = await Promise.all(Array.from({ length: AT_ONCE }, () => bill(director)));

    const year = yearAt(school);
    const expected = Array.from(
      { length: AT_ONCE },
      (_, i) => `${year}-${String(i + 1).padStart(6, '0')}`,
    );
    expect([...numbers].sort()).toEqual(expected);
  });

  it('takes the year from the clock of the school, not from the one of the server', async () => {
    const further = await harness.openSchool({ timezone: 'America/New_York' });
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T23:30:00Z') });

    expect(await write(school.id)).toBe('2027-000001');
    expect(await write(further.id)).toBe('2026-000001');
  });

  it('leaves no gap behind an invoice that was not written in the end', async () => {
    const refuse = () => {
      throw new Error('refused');
    };
    await expect(write(school.id, refuse)).rejects.toThrow('refused');

    expect(await write(school.id)).toBe(`${yearAt(school)}-000001`);
  });

  it('does not give the number of a cancelled invoice to another one', async () => {
    const cancelled = await harness.as(director).post('/api/billing/invoices').send(INVOICE);
    await harness.as(director).delete(`/api/billing/invoices/${cancelled.body.id}`).expect(204);

    expect(await bill(director)).toBe(`${yearAt(school)}-000002`);
  });

  it('refuses a total that an invoice cannot hold', async () => {
    const items = [{ label: 'Scolarité', quantity: 10, unitPrice: 5_000_000 }];
    const { body } = await harness
      .as(director)
      .post('/api/billing/invoices')
      .send({ ...INVOICE, items })
      .expect(400);

    expect(body.code).toBe('INVOICE_AMOUNT_TOO_HIGH');
  });
});
