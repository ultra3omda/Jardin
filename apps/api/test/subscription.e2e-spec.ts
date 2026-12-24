/**
 * What a school pays to Klasso: a price for each of its pupils, for a month or a
 * year. The bank is stood in for; everything else is real.
 */
import { createId } from '@paralleldrive/cuid2';
import { type BillingInterval, type SubscriptionPlan, type Tenant, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../src/payments/gateway/payment-gateway.interface';
import { type Account, SchoolHarness } from './support/school-harness';

/** What the bank says of an order. */
const [WAITING, PAID, REFUSED] = [0, 2, 6];
const DAY_MS = 24 * 60 * 60 * 1000;

const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

function monthsAfter(from: Date, months: number): Date {
  const end = new Date(from);
  end.setUTCMonth(end.getUTCMonth() + months);
  // The 31st plus a month is the last day of the next month, not the 3rd of the one after.
  if (end.getUTCDate() !== from.getUTCDate()) end.setUTCDate(0);
  return end;
}

describe('The subscription of a school (e2e)', () => {
  let harness: SchoolHarness;
  let bank: PaymentGateway;
  let school: Tenant;
  let director: Account;
  let monthly: SubscriptionPlan;
  let yearly: SubscriptionPlan;

  beforeAll(async () => {
    vi.stubEnv('ALLOW_MOCK_PAYMENTS', 'true');
    harness = await SchoolHarness.start('subscription');
    bank = harness.accounts.moduleRef.get<PaymentGateway>(PAYMENT_GATEWAY);
    const plan = (interval: BillingInterval, price: number) =>
      harness.prisma.subscriptionPlan.create({
        data: { id: createId(), code: `plan-${createId()}`, name: 'Standard', interval, price },
      });
    monthly = await plan('MONTHLY', 6);
    yearly = await plan('YEARLY', 60.5);
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    for (let i = 0; i < 3; i += 1) await harness.addPupil(school, null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await harness?.stop();
    await harness?.prisma.subscriptionPlan.deleteMany({
      where: { id: { in: [monthly.id, yearly.id] } },
    });
  });

  const bankSays = (orderStatus: number) =>
    vi.spyOn(bank, 'getStatus').mockResolvedValue({ orderStatus, raw: {} });

  const checkout = (plan = monthly) =>
    harness.as(director).post('/api/payments/checkout').send({ planCode: plan.code });

  const startPaying = async (plan = monthly): Promise<string> =>
    (await checkout(plan).expect(201)).body.orderNumber;

  const comeBack = (orderNumber: string) =>
    harness.accounts.http.get('/api/payments/return').query({ orderNumber });

  const bankCalls = (orderNumber: string) =>
    harness.accounts.http.get('/api/payments/callback').query({ orderNumber });

  const mine = async () =>
    (await harness.as(director).get('/api/subscriptions/me').expect(200)).body;

  const subscriptions = () =>
    harness.prisma.tenantSubscription.findMany({
      where: { tenantId: school.id },
      orderBy: { createdAt: 'asc' },
    });

  const orderOf = (orderNumber: string) =>
    harness.prisma.paymentTransaction.findUniqueOrThrow({ where: { orderNumber } });

  /** A period already paid for, whose end is `end`. */
  const alreadyPaid = (end: Date, plan = monthly) =>
    harness.prisma.tenantSubscription.create({
      data: {
        id: createId(),
        tenantId: school.id,
        planId: plan.id,
        status: 'ACTIVE',
        currentPeriodStart: monthsAfter(end, -1),
        currentPeriodEnd: end,
      },
    });

  describe('starting to pay', () => {
    it('counts the pupils of today, not those who left', async () => {
      await harness.addPupil(school, null, { status: 'ALUMNI' });
      await harness.addPupil(school, null, { deletedAt: new Date() });

      const res = await checkout(yearly).expect(201);

      expect(res.body).toMatchObject({ studentCount: 3, amount: 181.5, currency: 'TND' });
      expect((await orderOf(res.body.orderNumber)).amount.toNumber()).toBe(181.5);
    });

    it('brings back to a page of the school that says the result, in the language of the reader', async () => {
      const asked = vi.spyOn(bank, 'createPayment');
      await harness.prisma.user.update({
        where: { id: director.user.id },
        data: { locale: 'ar' },
      });

      const orderNumber = await startPaying();

      const { returnUrl, amountMillimes } = asked.mock.calls[0]![0];
      expect(amountMillimes).toBe(18_000);
      expect(new URL(returnUrl).pathname).toBe('/ar/billing/subscription');
      expect(new URL(returnUrl).searchParams.get('order')).toBe(orderNumber);
    });

    it('writes nothing when the bank does not take the order', async () => {
      vi.spyOn(bank, 'createPayment').mockRejectedValue(new Error('HTTP 500'));

      const refused = await checkout().expect(502);

      expect(refused.body.code).toBe('PAYMENT_GATEWAY_FAILED');
      expect(await subscriptions()).toEqual([]);
      expect(
        await harness.prisma.paymentTransaction.count({ where: { tenantId: school.id } }),
      ).toBe(0);
    });

    it('is not open to a demo school, where anybody is the director, and stays open next door', async () => {
      const asked = vi.spyOn(bank, 'createPayment');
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

      await checkout().expect(201);
    });

    it('leaves a trace of who did it', async () => {
      const orderNumber = await startPaying();
      const [trace] = await harness.traces(school, 'subscription.');
      expect(trace).toMatchObject({
        action: 'subscription.checkout_started',
        userId: director.user.id,
        metadata: { orderNumber, plan: 'Standard', studentsCount: 3, amount: 18 },
      });
    });
  });

  describe('once the bank says that it is paid', () => {
    it('opens the period, once, however many times the bank and the browser come back', async () => {
      bankSays(PAID);
      const orderNumber = await startPaying();

      await Promise.all([
        bankCalls(orderNumber).expect(200),
        comeBack(orderNumber).expect(200),
        bankCalls(orderNumber).expect(200),
      ]);
      const again = await comeBack(orderNumber).expect(200);

      expect(again.body).toEqual({ orderNumber, status: 'PAID' });
      const [subscription, ...others] = await subscriptions();
      expect(others).toEqual([]);
      const { status, currentPeriodStart, currentPeriodEnd } = subscription!;
      expect(status).toBe('ACTIVE');
      expect(currentPeriodEnd).toEqual(monthsAfter(currentPeriodStart!, 1));
      expect(await harness.traces(school, 'subscription.activated')).toMatchObject([
        {
          metadata: {
            orderNumber,
            plan: 'Standard',
            startDate: currentPeriodStart!.toISOString(),
            endDate: currentPeriodEnd!.toISOString(),
          },
        },
      ]);
    });

    it('writes that it is paid and that it is active together, or neither', async () => {
      bankSays(PAID);
      const orderNumber = await startPaying();
      vi.spyOn(AuditTrailService.prototype, 'record').mockRejectedValueOnce(new Error('cut off'));

      // An answer that is not 200 makes the bank call again.
      await bankCalls(orderNumber).expect(503);
      expect((await orderOf(orderNumber)).status).toBe('PENDING');

      await bankCalls(orderNumber).expect(200);
      expect((await orderOf(orderNumber)).status).toBe('PAID');
      expect(await mine()).toMatchObject({ status: 'ACTIVE', planCode: monthly.code });
    });

    it('opens the period of a payment that was written alone in the past', async () => {
      const orderNumber = await startPaying();
      await harness.prisma.paymentTransaction.update({
        where: { orderNumber },
        data: { status: 'PAID', paidAt: new Date() },
      });

      await comeBack(orderNumber).expect(200);

      expect(await mine()).toMatchObject({ status: 'ACTIVE' });
    });

    it('does not open again a period that was closed since', async () => {
      bankSays(PAID);
      const orderNumber = await startPaying();
      await comeBack(orderNumber);
      await harness.prisma.tenantSubscription.updateMany({
        where: { tenantId: school.id },
        data: { status: 'CANCELED' },
      });

      await comeBack(orderNumber).expect(200);

      expect((await subscriptions()).map(({ status }) => status)).toEqual(['CANCELED']);
    });
  });

  describe('renewing', () => {
    it('adds to the time that is left', async () => {
      const end = daysFromNow(20);
      const before = await alreadyPaid(end);
      bankSays(PAID);

      await comeBack(await startPaying(yearly)).expect(200);

      const [old, renewed] = await subscriptions();
      expect(old).toMatchObject({ id: before.id, status: 'CANCELED' });
      expect(renewed).toMatchObject({
        status: 'ACTIVE',
        currentPeriodStart: end,
        currentPeriodEnd: monthsAfter(end, 12),
      });
      expect(await mine()).toMatchObject({
        planCode: yearly.code,
        currentPeriodEnd: monthsAfter(end, 12).toISOString(),
      });
    });

    it('starts today when the time paid for is over', async () => {
      await alreadyPaid(daysFromNow(-40));
      bankSays(PAID);

      await comeBack(await startPaying()).expect(200);

      const [, renewed] = await subscriptions();
      expect(renewed!.currentPeriodStart!.getTime()).toBeGreaterThan(daysFromNow(-1).getTime());
    });

    it('counts both when two orders are paid at the same moment', async () => {
      bankSays(PAID);
      const orders = [await startPaying(), await startPaying()];

      await Promise.all(orders.map((order) => comeBack(order).expect(200)));

      const active = (await subscriptions()).filter(({ status }) => status === 'ACTIVE');
      expect(active).toHaveLength(1);
      const [{ currentPeriodEnd }] = active as [(typeof active)[0]];
      expect(currentPeriodEnd!.getTime()).toBeGreaterThan(daysFromNow(55).getTime());
    });
  });

  describe('a payment that does not come', () => {
    it('never hides the plan that is running', async () => {
      const end = daysFromNow(100);
      await alreadyPaid(end, yearly);
      bankSays(WAITING);

      const orderNumber = await startPaying(monthly);

      expect((await comeBack(orderNumber).expect(200)).body.status).toBe('PENDING');
      expect(await mine()).toMatchObject({
        planCode: yearly.code,
        status: 'ACTIVE',
        currentPeriodEnd: end.toISOString(),
      });
    });

    it('is written as refused, and can still be paid with another card', async () => {
      const says = bankSays(REFUSED);
      const orderNumber = await startPaying();

      expect((await comeBack(orderNumber).expect(200)).body.status).toBe('FAILED');
      expect((await orderOf(orderNumber)).status).toBe('FAILED');
      expect((await subscriptions()).map(({ status }) => status)).toEqual(['CANCELED']);

      says.mockResolvedValue({ orderStatus: PAID, raw: {} });
      expect((await comeBack(orderNumber).expect(200)).body.status).toBe('PAID');
      expect(await mine()).toMatchObject({ status: 'ACTIVE' });
    });

    it('stays as it is while the bank does not answer', async () => {
      vi.spyOn(bank, 'getStatus').mockRejectedValue(new Error('timeout'));
      const orderNumber = await startPaying();

      const unanswered = await comeBack(orderNumber).expect(502);

      expect(unanswered.body.code).toBe('PAYMENT_GATEWAY_FAILED');
      expect((await orderOf(orderNumber)).status).toBe('PENDING');
    });
  });

  describe('what the school reads', () => {
    it('is that nothing was ever paid, even after a payment that was given up', async () => {
      await startPaying();
      expect(await mine()).toEqual({
        id: null,
        planCode: null,
        planName: null,
        status: null,
        currentPeriodEnd: null,
      });
    });

    it('is that the time paid for is over', async () => {
      const { id } = await alreadyPaid(daysFromNow(-3));
      await startPaying(yearly);
      expect(await mine()).toMatchObject({ id, status: 'PAST_DUE', planName: 'Standard' });
    });

    it('is never about another school', async () => {
      await alreadyPaid(daysFromNow(10));
      const elsewhere = await harness.openSchool();
      const other = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
      const res = await harness.as(other).get('/api/subscriptions/me').expect(200);
      expect(res.body.id).toBeNull();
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
