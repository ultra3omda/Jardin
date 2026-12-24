/**
 * What Klasso sells, in every environment: a school without a plan to choose could
 * not subscribe. The prices are per pupil, and those of the public page
 * (`apps/web/messages/<language>/landing.json`).
 */
import { createId } from '@paralleldrive/cuid2';
import { Prisma, type PrismaClient, type SubscriptionPlan } from '@prisma/client';

type Offer = Pick<SubscriptionPlan, 'code' | 'name' | 'interval' | 'maxStudents'> & {
  /** In dinars, for one pupil. */
  price: string;
};

const SMALL_SCHOOL = 50;
const MIDDLE_SCHOOL = 200;

const OFFERS: Offer[] = [
  {
    code: 'starter-monthly',
    name: 'Starter (mensuel)',
    interval: 'MONTHLY',
    price: '7.000',
    maxStudents: SMALL_SCHOOL,
  },
  {
    code: 'standard-monthly',
    name: 'Standard (mensuel)',
    interval: 'MONTHLY',
    price: '6.000',
    maxStudents: MIDDLE_SCHOOL,
  },
  {
    code: 'pro-monthly',
    name: 'Pro (mensuel)',
    interval: 'MONTHLY',
    price: '5.000',
    maxStudents: null,
  },
  {
    code: 'starter-annual',
    name: 'Starter (annuel)',
    interval: 'YEARLY',
    price: '59.000',
    maxStudents: SMALL_SCHOOL,
  },
  {
    code: 'standard-annual',
    name: 'Standard (annuel)',
    interval: 'YEARLY',
    price: '49.000',
    maxStudents: MIDDLE_SCHOOL,
  },
  {
    code: 'pro-annual',
    name: 'Pro (annuel)',
    interval: 'YEARLY',
    price: '39.000',
    maxStudents: null,
  },
];

export async function ensureSubscriptionPlans(
  db: Pick<PrismaClient, 'subscriptionPlan'>,
): Promise<void> {
  for (const { code, price, ...offer } of OFFERS) {
    const facts = { ...offer, price: new Prisma.Decimal(price), currency: 'TND', active: true };
    await db.subscriptionPlan.upsert({
      where: { code },
      update: facts,
      create: { id: createId(), code, ...facts },
    });
  }
}
