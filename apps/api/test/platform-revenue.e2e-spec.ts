/** What Klasso earns: the figures its own team reads. */
import { createId } from '@paralleldrive/cuid2';
import { type BillingInterval, type SubscriptionPlan, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { MOCK_ORDER_PREFIX } from '../src/payments/gateway/mock.gateway';
import { SchoolHarness } from './support/school-harness';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

interface Figures {
  mrr: number;
  arr: number;
  activeSubscriptions: number;
  students: number;
}

describe('The revenue of the platform (e2e)', () => {
  let harness: SchoolHarness;
  let token: string;
  let monthly: SubscriptionPlan;
  let yearly: SubscriptionPlan;

  beforeAll(async () => {
    harness = await SchoolHarness.start('platform-revenue');
    const admin = await harness.accounts.createAccount(null, UserRole.SUPER_ADMIN);
    token = (await harness.accounts.login(admin)).accessToken;
    // The price is for one pupil: it says nothing of what a school pays.
    const plan = (interval: BillingInterval) =>
      harness.prisma.subscriptionPlan.create({
        data: { id: createId(), code: `plan-${createId()}`, name: 'Standard', interval, price: 6 },
      });
    monthly = await plan('MONTHLY');
    yearly = await plan('YEARLY');
  });

  afterAll(async () => {
    await harness?.stop();
    await harness?.prisma.subscriptionPlan.deleteMany({
      where: { id: { in: [monthly.id, yearly.id] } },
    });
  });

  const read = async (): Promise<Figures> => {
    const { body } = await harness.accounts.http
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    return body as Figures;
  };

  /** What the figures gain while `work` is done: other schools share the database. */
  const gainOf = async (work: () => Promise<unknown>): Promise<Figures> => {
    const before = await read();
    await work();
    const after = await read();
    const gain = (key: keyof Figures) => Number((after[key] - before[key]).toFixed(3));
    return {
      mrr: gain('mrr'),
      arr: gain('arr'),
      activeSubscriptions: gain('activeSubscriptions'),
      students: gain('students'),
    };
  };

  /** A plan that runs until `end`, with what was paid for it. */
  const paidBy = async (
    school: Tenant,
    plan: SubscriptionPlan,
    amount: number,
    { end = daysFromNow(10), gatewayOrderId = createId() } = {},
  ) => {
    const { id: subscriptionId } = await harness.prisma.tenantSubscription.create({
      data: {
        id: createId(),
        tenantId: school.id,
        planId: plan.id,
        status: 'ACTIVE',
        currentPeriodEnd: end,
      },
    });
    await harness.prisma.paymentTransaction.create({
      data: {
        id: createId(),
        tenantId: school.id,
        subscriptionId,
        orderNumber: `SUB${createId()}`,
        gatewayOrderId,
        amount,
        status: 'PAID',
        paidAt: new Date(),
      },
    });
  };

  it('is what schools paid for all their pupils, a year being spread over its months', async () => {
    const [school, other] = [await harness.openSchool(), await harness.openSchool()];
    const gain = await gainOf(async () => {
      await paidBy(school, monthly, 1200); // 200 pupils at 6 dinars
      await paidBy(other, yearly, 12_000);
    });
    expect(gain).toEqual({ mrr: 2200, arr: 26_400, activeSubscriptions: 2, students: 0 });
  });

  it('counts a school once, for the plan that lasts the longest', async () => {
    const school = await harness.openSchool();
    const gain = await gainOf(async () => {
      await paidBy(school, monthly, 1100, { end: daysFromNow(5) });
      await paidBy(school, monthly, 1200, { end: daysFromNow(35) });
    });
    expect(gain).toMatchObject({ mrr: 1200, activeSubscriptions: 1 });
  });

  it('leaves out plans that are over, demo schools and payments only pretended', async () => {
    const gain = await gainOf(async () => {
      await paidBy(await harness.openSchool(), monthly, 700, { end: daysFromNow(-1) });
      await paidBy(await harness.openSchool({ slug: `demo-${createId()}` }), monthly, 900);
      await paidBy(await harness.openSchool(), monthly, 800, {
        gatewayOrderId: `${MOCK_ORDER_PREFIX}SUB1`,
      });
    });
    expect(gain).toMatchObject({ mrr: 0, arr: 0, activeSubscriptions: 0 });
  });

  it('comes with the pupils of today, not those who left', async () => {
    const school = await harness.openSchool();
    const gain = await gainOf(async () => {
      await harness.addPupil(school, null);
      await harness.addPupil(school, null, { status: 'ALUMNI' });
    });
    expect(gain.students).toBe(1);
  });
});
