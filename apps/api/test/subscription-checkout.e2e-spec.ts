/** Starting to pay the subscription: what it costs, who can, and what is written when. */
import { createId } from '@paralleldrive/cuid2';
import { type SubscriptionPlan, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { SchoolHarness } from './support/school-harness';
import { closePlans, openPlans, SchoolThatPays } from './support/school-that-pays';

describe('Starting to pay the subscription (e2e)', () => {
  let harness: SchoolHarness;
  let monthly: SubscriptionPlan;
  let yearly: SubscriptionPlan;
  let payer: SchoolThatPays;

  beforeAll(async () => {
    vi.stubEnv('ALLOW_MOCK_PAYMENTS', 'true');
    harness = await SchoolHarness.start('checkout');
    ({ monthly, yearly } = await openPlans(harness));
  });

  beforeEach(async () => {
    payer = await SchoolThatPays.open(harness, { monthly, yearly });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await harness?.stop();
    await closePlans(harness, { monthly, yearly });
    await harness.prisma.subscriptionPlan.deleteMany({ where: { id: { in: added } } });
  });

  const added: string[] = [];
  const addPlan = async (data: { price: number; active?: boolean }): Promise<SubscriptionPlan> => {
    const id = createId();
    added.push(id);
    return harness.prisma.subscriptionPlan.create({
      data: { id, code: `plan-${id}`, name: 'Standard', ...data },
    });
  };

  it('starts from the plans that are open, the cheapest first', async () => {
    const closed = await addPlan({ price: 1, active: false });

    const { body } = await harness.as(payer.director).get('/api/payments/plans').expect(200);

    const known = [closed, monthly, yearly].map(({ code }) => code);
    const plan = { name: 'Standard', currency: 'TND', maxStudents: null };
    expect(body.filter(({ code }: SubscriptionPlan) => known.includes(code))).toEqual([
      { ...plan, code: monthly.code, interval: 'MONTHLY', price: 6 },
      { ...plan, code: yearly.code, interval: 'YEARLY', price: 60.5 },
    ]);
  });

  it('does not ask the bank for a plan that has no price', async () => {
    const asked = vi.spyOn(payer.bank, 'createPayment');

    const refused = await payer.checkout(await addPlan({ price: 0 })).expect(400);

    expect(refused.body.code).toBe('INVALID_AMOUNT');
    expect(asked).not.toHaveBeenCalled();
    expect(await payer.subscriptions()).toEqual([]);
  });

  it('counts the pupils of today, not those who left', async () => {
    await harness.addPupil(payer.school, null, { status: 'ALUMNI' });
    await harness.addPupil(payer.school, null, { deletedAt: new Date() });

    const res = await payer.checkout(yearly).expect(201);

    expect(res.body).toMatchObject({ studentCount: 3, amount: 181.5, currency: 'TND' });
    expect((await payer.orderOf(res.body.orderNumber)).amount.toNumber()).toBe(181.5);
  });

  it('brings back to a page of the school that says the result, in the language of the reader', async () => {
    const asked = vi.spyOn(payer.bank, 'createPayment');
    await harness.prisma.user.update({
      where: { id: payer.director.user.id },
      data: { locale: 'ar' },
    });

    const orderNumber = await payer.startPaying();

    const { returnUrl, amountMillimes } = asked.mock.calls[0]![0];
    expect(amountMillimes).toBe(18_000);
    expect(new URL(returnUrl).pathname).toBe('/ar/billing/subscription');
    expect(new URL(returnUrl).searchParams.get('order')).toBe(orderNumber);
  });

  it('writes nothing when the bank does not take the order', async () => {
    vi.spyOn(payer.bank, 'createPayment').mockRejectedValue(new Error('HTTP 500'));

    const refused = await payer.checkout().expect(502);

    expect(refused.body.code).toBe('PAYMENT_GATEWAY_FAILED');
    expect(await payer.subscriptions()).toEqual([]);
    expect(
      await harness.prisma.paymentTransaction.count({ where: { tenantId: payer.school.id } }),
    ).toBe(0);
  });

  it('is not open to a demo school, where anybody is the director, and stays open next door', async () => {
    const asked = vi.spyOn(payer.bank, 'createPayment');
    const demo = await harness.openSchool({ slug: `demo-${createId()}` });
    const visitor = await harness.account(demo, UserRole.SCHOOL_ADMIN);
    await harness.addPupil(demo, null);

    const refused = await harness
      .as(visitor)
      .post('/api/payments/checkout')
      .send({ planCode: monthly.code })
      .expect(403);

    expect(refused.body).toMatchObject({
      code: 'DEMO_NO_PAYMENT',
      message: "Le paiement en ligne n'est pas ouvert dans une école de démonstration.",
    });
    expect(asked).not.toHaveBeenCalled();
    const ofDemo = { where: { tenantId: demo.id } };
    expect(await harness.prisma.tenantSubscription.count(ofDemo)).toBe(0);
    expect(await harness.prisma.paymentTransaction.count(ofDemo)).toBe(0);
    expect(await harness.traces(demo, 'subscription.')).toEqual([]);

    await payer.checkout().expect(201);
  });

  it('leaves a trace of who did it', async () => {
    const orderNumber = await payer.startPaying();
    const [trace] = await harness.traces(payer.school, 'subscription.');
    expect(trace).toMatchObject({
      action: 'subscription.checkout_started',
      userId: payer.director.user.id,
      metadata: { orderNumber, plan: 'Standard', studentsCount: 3, amount: 18 },
    });
  });
});

describe('A server without the settings of the bank (e2e)', () => {
  let harness: SchoolHarness;

  beforeAll(async () => {
    harness = await SchoolHarness.start('no-bank');
  });

  afterAll(async () => {
    await harness?.stop();
  });

  it('says so, and writes nothing', async () => {
    const school = await harness.openSchool();
    const director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    await harness.addPupil(school, null);
    const plan = await harness.prisma.subscriptionPlan.create({
      data: { id: createId(), code: `plan-${createId()}`, name: 'Standard', price: 6 },
    });

    const refused = await harness
      .as(director)
      .post('/api/payments/checkout')
      .send({ planCode: plan.code })
      .expect(503);

    expect(refused.body.code).toBe('PAYMENTS_NOT_CONFIGURED');
    const where = { tenantId: school.id };
    expect(await harness.prisma.tenantSubscription.count({ where })).toBe(0);
    expect(await harness.prisma.paymentTransaction.count({ where })).toBe(0);
    await harness.prisma.subscriptionPlan.delete({ where: { id: plan.id } });
  });
});
