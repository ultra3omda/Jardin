/**
 * What a school pays to Klasso: a price for each of its pupils, for a month or a
 * year. The bank is stood in for; everything else is real.
 */
import { type SubscriptionPlan, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import { SchoolHarness } from './support/school-harness';
import {
  closePlans,
  daysFromNow,
  monthsAfter,
  openPlans,
  PAID,
  REFUSED,
  SchoolThatPays,
  WAITING,
} from './support/school-that-pays';

describe('The subscription of a school (e2e)', () => {
  let harness: SchoolHarness;
  let monthly: SubscriptionPlan;
  let yearly: SubscriptionPlan;
  let payer: SchoolThatPays;

  beforeAll(async () => {
    vi.stubEnv('ALLOW_MOCK_PAYMENTS', 'true');
    harness = await SchoolHarness.start('subscription');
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
  });

  describe('once the bank says that it is paid', () => {
    it('opens the period, once, however many times the bank and the browser come back', async () => {
      payer.bankSays(PAID);
      const orderNumber = await payer.startPaying();

      await Promise.all([
        payer.bankCalls(orderNumber).expect(200),
        payer.comeBack(orderNumber).expect(200),
        payer.bankCalls(orderNumber).expect(200),
      ]);
      const again = await payer.comeBack(orderNumber).expect(200);

      expect(again.body).toEqual({ orderNumber, status: 'PAID' });
      const [subscription, ...others] = await payer.subscriptions();
      expect(others).toEqual([]);
      const { status, currentPeriodStart, currentPeriodEnd } = subscription!;
      expect(status).toBe('ACTIVE');
      expect(currentPeriodEnd).toEqual(monthsAfter(currentPeriodStart!, 1));
      expect(await harness.traces(payer.school, 'subscription.activated')).toMatchObject([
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
      payer.bankSays(PAID);
      const orderNumber = await payer.startPaying();
      vi.spyOn(AuditTrailService.prototype, 'record').mockRejectedValueOnce(new Error('cut off'));

      // An answer that is not 200 makes the bank call again.
      await payer.bankCalls(orderNumber).expect(503);
      expect((await payer.orderOf(orderNumber)).status).toBe('PENDING');

      await payer.bankCalls(orderNumber).expect(200);
      expect((await payer.orderOf(orderNumber)).status).toBe('PAID');
      expect(await payer.mine()).toMatchObject({ status: 'ACTIVE', planCode: monthly.code });
    });

    it('opens the period of a payment that was written alone in the past', async () => {
      const orderNumber = await payer.startPaying();
      await harness.prisma.paymentTransaction.update({
        where: { orderNumber },
        data: { status: 'PAID', paidAt: new Date() },
      });

      await payer.comeBack(orderNumber).expect(200);

      expect(await payer.mine()).toMatchObject({ status: 'ACTIVE' });
    });

    it('does not open again a period that was closed since', async () => {
      payer.bankSays(PAID);
      const orderNumber = await payer.startPaying();
      await payer.comeBack(orderNumber);
      await harness.prisma.tenantSubscription.updateMany({
        where: { tenantId: payer.school.id },
        data: { status: 'CANCELED' },
      });

      await payer.comeBack(orderNumber).expect(200);

      expect((await payer.subscriptions()).map(({ status }) => status)).toEqual(['CANCELED']);
    });
  });

  describe('renewing', () => {
    it('adds to the time that is left', async () => {
      const end = daysFromNow(20);
      const before = await payer.alreadyPaid(end);
      payer.bankSays(PAID);

      await payer.comeBack(await payer.startPaying(yearly)).expect(200);

      const [old, renewed] = await payer.subscriptions();
      expect(old).toMatchObject({ id: before.id, status: 'CANCELED' });
      expect(renewed).toMatchObject({
        status: 'ACTIVE',
        currentPeriodStart: end,
        currentPeriodEnd: monthsAfter(end, 12),
      });
      expect(await payer.mine()).toMatchObject({
        planCode: yearly.code,
        currentPeriodEnd: monthsAfter(end, 12).toISOString(),
      });
    });

    it('starts today when the time paid for is over', async () => {
      await payer.alreadyPaid(daysFromNow(-40));
      payer.bankSays(PAID);

      await payer.comeBack(await payer.startPaying()).expect(200);

      const [, renewed] = await payer.subscriptions();
      expect(renewed!.currentPeriodStart!.getTime()).toBeGreaterThan(daysFromNow(-1).getTime());
    });

    it('counts both when two orders are paid at the same moment', async () => {
      payer.bankSays(PAID);
      const orders = [await payer.startPaying(), await payer.startPaying()];

      await Promise.all(orders.map((order) => payer.comeBack(order).expect(200)));

      const active = (await payer.subscriptions()).filter(({ status }) => status === 'ACTIVE');
      expect(active).toHaveLength(1);
      const [{ currentPeriodEnd }] = active as [(typeof active)[0]];
      expect(currentPeriodEnd!.getTime()).toBeGreaterThan(daysFromNow(55).getTime());
    });
  });

  describe('a payment that does not come', () => {
    it('never hides the plan that is running', async () => {
      const end = daysFromNow(100);
      await payer.alreadyPaid(end, yearly);
      payer.bankSays(WAITING);

      const orderNumber = await payer.startPaying(monthly);

      expect((await payer.comeBack(orderNumber).expect(200)).body.status).toBe('PENDING');
      expect(await payer.mine()).toMatchObject({
        planCode: yearly.code,
        status: 'ACTIVE',
        currentPeriodEnd: end.toISOString(),
      });
    });

    it('is written as refused, and can still be paid with another card', async () => {
      const says = payer.bankSays(REFUSED);
      const orderNumber = await payer.startPaying();

      expect((await payer.comeBack(orderNumber).expect(200)).body.status).toBe('FAILED');
      expect((await payer.orderOf(orderNumber)).status).toBe('FAILED');
      expect((await payer.subscriptions()).map(({ status }) => status)).toEqual(['CANCELED']);

      says.mockResolvedValue({ orderStatus: PAID, raw: {} });
      expect((await payer.comeBack(orderNumber).expect(200)).body.status).toBe('PAID');
      expect(await payer.mine()).toMatchObject({ status: 'ACTIVE' });
    });

    it('is not confirmed while the bank does not say, and the bank has to call again', async () => {
      const says = vi.spyOn(payer.bank, 'getStatus').mockRejectedValue(new Error('no status'));
      const orderNumber = await payer.startPaying();

      const { body } = await payer.comeBack(orderNumber).expect(200);
      await payer.bankCalls(orderNumber).expect(503);

      expect(body).toEqual({ orderNumber, status: 'PENDING' });
      expect((await payer.orderOf(orderNumber)).status).toBe('PENDING');

      says.mockResolvedValue({ orderStatus: PAID, raw: {} });
      await payer.bankCalls(orderNumber).expect(200);
      expect(await payer.mine()).toMatchObject({ status: 'ACTIVE' });
    });
  });

  describe('what the school reads', () => {
    it('is that nothing was ever paid, even after a payment that was given up', async () => {
      await payer.startPaying();
      expect(await payer.mine()).toEqual({
        id: null,
        planCode: null,
        planName: null,
        status: null,
        currentPeriodEnd: null,
      });
    });

    it('is that the time paid for is over', async () => {
      const { id } = await payer.alreadyPaid(daysFromNow(-3));
      await payer.startPaying(yearly);
      expect(await payer.mine()).toMatchObject({ id, status: 'PAST_DUE', planName: 'Standard' });
    });

    it('is never about another school', async () => {
      await payer.alreadyPaid(daysFromNow(10));
      const elsewhere = await harness.openSchool();
      const other = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
      const res = await harness.as(other).get('/api/subscriptions/me').expect(200);
      expect(res.body.id).toBeNull();
    });
  });
});
