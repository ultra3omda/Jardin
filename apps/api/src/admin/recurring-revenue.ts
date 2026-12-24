import { type BillingInterval, Prisma, type PrismaClient } from '@prisma/client';

import { MILLIMES } from '../common/validation/is-amount';
import { MOCK_ORDER_PREFIX } from '../payments/gateway/mock.gateway';

const MONTHS_IN_A_YEAR = 12;

export interface RecurringRevenue {
  /** Schools that have a plan today. */
  activeSubscriptions: number;
  /** For a month, and for a year. */
  mrr: number;
  arr: number;
}

/**
 * What schools really pay for the plan they have today: the last amount received
 * for it, a year being spread over its months. One plan for each school, the one
 * that lasts the longest; none whose payment was only pretended.
 */
export async function recurringRevenue(
  db: Pick<PrismaClient, 'tenantSubscription'>,
  schools: Prisma.TenantWhereInput,
  now: Date,
): Promise<RecurringRevenue> {
  const plans = await db.tenantSubscription.findMany({
    where: {
      status: 'ACTIVE',
      currentPeriodEnd: { gt: now },
      tenant: schools,
      transactions: { none: { gatewayOrderId: { startsWith: MOCK_ORDER_PREFIX } } },
    },
    orderBy: { currentPeriodEnd: 'desc' },
    distinct: ['tenantId'],
    select: {
      plan: { select: { interval: true } },
      transactions: {
        where: { status: 'PAID' },
        orderBy: { paidAt: 'desc' },
        take: 1,
        select: { amount: true },
      },
    },
  });
  const monthly = plans.reduce(
    (sum, { plan, transactions: [last] }) =>
      last ? sum.add(monthlyShare(last.amount, plan.interval)) : sum,
    new Prisma.Decimal(0),
  );
  return {
    activeSubscriptions: plans.length,
    mrr: monthly.toDecimalPlaces(MILLIMES).toNumber(),
    arr: monthly.mul(MONTHS_IN_A_YEAR).toDecimalPlaces(MILLIMES).toNumber(),
  };
}

const monthlyShare = (amount: Prisma.Decimal, interval: BillingInterval): Prisma.Decimal =>
  interval === 'YEARLY' ? amount.div(MONTHS_IN_A_YEAR) : amount;
