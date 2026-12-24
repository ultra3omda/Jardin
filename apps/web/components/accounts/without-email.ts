import { isUndeliverableEmail } from '@ecole-saas/shared';

/** Added to the address of a list of accounts, it shows only those without an address. */
export const WITHOUT_EMAIL = '?email=none';

export const asksWithoutEmail = (query: URLSearchParams): boolean => query.get('email') === 'none';

interface Account {
  email: string;
  deletedAt: string | null;
}

/** The accounts in use that nothing reaches: an import had to invent their address. */
export function withoutEmail<T extends Account>(accounts: readonly T[]): T[] {
  return accounts.filter(({ email, deletedAt }) => !deletedAt && isUndeliverableEmail(email));
}
