import { isUndeliverableEmail } from '@ecole-saas/shared';
import { z } from 'zod';

const address = z.string().trim().min(1).email();

/** The address of an account can be corrected, not taken away. One that has none may stay so. */
export const accountAddress = (hasEmail: boolean) =>
  hasEmail ? address : address.or(z.literal(''));

/** What the field shows at first: an address that an import had to invent is not one. */
export const shownAddress = (email: string): string => (isUndeliverableEmail(email) ? '' : email);
