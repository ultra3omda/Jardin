/**
 * Which cash a till takes: what changed hands since the day it was opened, at the
 * school. The rest was in the drawer already when its float was counted, or never was.
 */
import { isoDateIn } from '@ecole-saas/shared';
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { addInvoice } from './support/invoice-rows';
import { type Account, SchoolHarness } from './support/school-harness';

const TUNIS = 'Africa/Tunis';
const DAY_MS = 86_400_000;
const FLOAT = 50;
const AMOUNT = 10;

const before = (days: number): Date => new Date(Date.now() - days * DAY_MS);
const dayBefore = (days: number): string => isoDateIn(TUNIS, before(days));

describe('The days of a till (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('till-days');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: TUNIS });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  afterAll(async () => {
    await harness?.stop();
  });

  async function openTill(openedAt: Date): Promise<void> {
    const { body } = await harness
      .as(director)
      .post('/api/cash-register/open')
      .send({ openingFloat: FLOAT })
      .expect(201);
    await harness.prisma.cashRegisterSession.update({
      where: { id: body.id },
      data: { openedAt },
    });
  }

  const inTill = async (): Promise<number> =>
    (await harness.as(director).get('/api/cash-register/current').expect(200)).body.liveExpected;

  /** Both say whether the till took it. */
  const receive = async (paidOn: string): Promise<boolean> => {
    const { id } = await addInvoice(harness, school);
    const { body } = await harness
      .as(director)
      .post(`/api/billing/invoices/${id}/payments`)
      .send({ amount: AMOUNT, method: 'cash', paidOn })
      .expect(201);
    return body.payments[0].isInTill;
  };
  const spend = async (paidAt: string): Promise<boolean> => {
    const { body } = await harness
      .as(director)
      .post('/api/expenses')
      .send({ category: 'Fournitures', amount: AMOUNT, method: 'cash', paidAt })
      .expect(201);
    return body.isInTill;
  };

  describe.each([
    ['a payment', receive, AMOUNT],
    ['an expense', spend, -AMOUNT],
  ] as const)('%s in cash', (_what, record, change) => {
    it('leaves the till as it is when it is of a day before', async () => {
      await openTill(new Date());

      expect(await record(dayBefore(5))).toBe(false);
      expect(await inTill()).toBe(FLOAT);

      expect(await record(dayBefore(0))).toBe(true);
      expect(await inTill()).toBe(FLOAT + change);
    });

    it('enters a till that nobody closed since, from the day it was opened', async () => {
      await openTill(before(3));

      expect(await record(dayBefore(4))).toBe(false);
      expect(await record(dayBefore(3))).toBe(true);
      expect(await record(dayBefore(1))).toBe(true);
      expect(await inTill()).toBe(FLOAT + 2 * change);
    });

    it('goes by the day of the school: half past midnight there is the evening before here', async () => {
      await openTill(new Date(`${dayBefore(1)}T23:30:00.000Z`));

      expect(await record(dayBefore(1))).toBe(false);
      expect(await record(dayBefore(0))).toBe(true);
    });
  });
});
