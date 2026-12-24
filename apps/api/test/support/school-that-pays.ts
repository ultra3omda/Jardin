import { createId } from '@paralleldrive/cuid2';
import { type BillingInterval, type SubscriptionPlan, type Tenant, UserRole } from '@prisma/client';
import { vi } from 'vitest';

import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../../src/payments/gateway/payment-gateway.interface';
import type { Account, SchoolHarness } from './school-harness';

/** What the bank says of an order. */
export const [WAITING, PAID, REFUSED] = [0, 2, 6];
const DAY_MS = 24 * 60 * 60 * 1000;

export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

export function monthsAfter(from: Date, months: number): Date {
  const end = new Date(from);
  end.setUTCMonth(end.getUTCMonth() + months);
  // The 31st plus a month is the last day of the next month, not the 3rd of the one after.
  if (end.getUTCDate() !== from.getUTCDate()) end.setUTCDate(0);
  return end;
}

interface Plans {
  monthly: SubscriptionPlan;
  yearly: SubscriptionPlan;
}

export async function openPlans({ prisma }: SchoolHarness): Promise<Plans> {
  const plan = (interval: BillingInterval, price: number) =>
    prisma.subscriptionPlan.create({
      data: { id: createId(), code: `plan-${createId()}`, name: 'Standard', interval, price },
    });
  return { monthly: await plan('MONTHLY', 6), yearly: await plan('YEARLY', 60.5) };
}

/** Once the schools are gone: their subscriptions name the plans. */
export async function closePlans({ prisma }: SchoolHarness, plans: Plans): Promise<void> {
  await prisma.subscriptionPlan.deleteMany({
    where: { id: { in: [plans.monthly.id, plans.yearly.id] } },
  });
}

/** A school of three pupils and its director. The bank is stood in for; the rest is real. */
export class SchoolThatPays {
  private constructor(
    private readonly harness: SchoolHarness,
    private readonly plans: Plans,
    readonly school: Tenant,
    readonly director: Account,
  ) {}

  static async open(harness: SchoolHarness, plans: Plans): Promise<SchoolThatPays> {
    const school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    const director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    for (let i = 0; i < 3; i += 1) await harness.addPupil(school, null);
    return new SchoolThatPays(harness, plans, school, director);
  }

  get bank(): PaymentGateway {
    return this.harness.accounts.moduleRef.get<PaymentGateway>(PAYMENT_GATEWAY);
  }

  bankSays(orderStatus: number) {
    return vi.spyOn(this.bank, 'getStatus').mockResolvedValue({ orderStatus, raw: {} });
  }

  checkout({ code }: SubscriptionPlan = this.plans.monthly) {
    return this.harness.as(this.director).post('/api/payments/checkout').send({ planCode: code });
  }

  async startPaying(plan?: SubscriptionPlan): Promise<string> {
    return (await this.checkout(plan).expect(201)).body.orderNumber;
  }

  comeBack(orderNumber: string) {
    return this.harness.accounts.http.get('/api/payments/return').query({ orderNumber });
  }

  bankCalls(orderNumber: string) {
    return this.harness.accounts.http.get('/api/payments/callback').query({ orderNumber });
  }

  async mine() {
    return (await this.harness.as(this.director).get('/api/subscriptions/me').expect(200)).body;
  }

  subscriptions() {
    return this.harness.prisma.tenantSubscription.findMany({
      where: { tenantId: this.school.id },
      orderBy: { createdAt: 'asc' },
    });
  }

  orderOf(orderNumber: string) {
    return this.harness.prisma.paymentTransaction.findUniqueOrThrow({ where: { orderNumber } });
  }

  /** A period already paid for, whose end is `end`. */
  alreadyPaid(end: Date, plan: SubscriptionPlan = this.plans.monthly) {
    return this.harness.prisma.tenantSubscription.create({
      data: {
        id: createId(),
        tenantId: this.school.id,
        planId: plan.id,
        status: 'ACTIVE',
        currentPeriodStart: monthsAfter(end, -1),
        currentPeriodEnd: end,
      },
    });
  }
}
