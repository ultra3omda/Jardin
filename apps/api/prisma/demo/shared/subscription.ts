/** What the school pays to Klasso: a year, for the pupils it has. */
import type { SubscriptionPlan } from '@prisma/client';

import { addMonths, instantAt } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';

const MONTHS_PAID = 12;
const PAID_AT = '10:00';
const ORDER_LENGTH = 24;

export function subscriptionRows(
  school: DemoSchool,
  { id: planId, price }: Pick<SubscriptionPlan, 'id' | 'price'>,
): SchoolRows {
  const { startDate } = school.clock.terms[0];
  const id = school.rowId('subscription');
  const paidAt = instantAt(startDate, PAID_AT);
  return {
    TenantSubscription: [
      {
        id,
        planId,
        status: 'ACTIVE',
        currentPeriodStart: paidAt,
        currentPeriodEnd: instantAt(addMonths(startDate, MONTHS_PAID), PAID_AT),
        createdAt: paidAt,
      },
    ],
    PaymentTransaction: [
      {
        id: school.rowId('subscription', 'payment'),
        subscriptionId: id,
        orderNumber: orderNumberOf(school),
        amount: price.mul(school.pupils.length),
        status: 'PAID',
        paidAt,
        createdAt: paidAt,
      },
    ],
  };
}

/** Its own for each school, in the shape of the orders of Klasso. */
const orderNumberOf = ({ slug }: DemoSchool): string =>
  `SUB${slug.replace(/[^0-9a-z]/g, '').padEnd(ORDER_LENGTH, '0')}`;
