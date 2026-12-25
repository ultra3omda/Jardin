import { isUndeliverableEmail } from '@ecole-saas/shared';
import type { Prisma } from '@prisma/client';

/** What tells whether a notice gets to somebody who does not open Klasso. */
export const WITHIN_REACH = {
  email: true,
  emailNotificationsEnabled: true,
  expoPushToken: true,
  pushEnabled: true,
} satisfies Prisma.UserSelect;

type MaybeReached = Prisma.UserGetPayload<{ select: typeof WITHIN_REACH }>;

/** On their phone, or by mail at an address that exists. */
export const isWithinReach = (person: MaybeReached): boolean =>
  (person.pushEnabled && !!person.expoPushToken) ||
  (person.emailNotificationsEnabled && !isUndeliverableEmail(person.email));
