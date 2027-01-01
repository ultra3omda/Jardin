import { isUndeliverableEmail } from '@ecole-saas/shared';
import type { Prisma } from '@prisma/client';

/** RFC 2606 keeps `.invalid` for what must never exist: nothing can be sent there. */
const NOWHERE = 'sans-acces.invalid';

/**
 * What tells the record of somebody who never opens Klasso from an account. The column of the
 * address must be filled, and no two people of a school share one: it is made from their id.
 */
export const withoutAccess = (id: string) =>
  ({
    hasAccess: false,
    email: `${id}@${NOWHERE}`,
    emailVerifiedAt: null,
  }) satisfies Partial<Prisma.UserCreateManyInput>;

/** An address is what lets somebody in: writing a real one to them opens their access. */
export const givesAccess = (person: { hasAccess: boolean }, email: string): boolean =>
  !person.hasAccess && !isUndeliverableEmail(email);
