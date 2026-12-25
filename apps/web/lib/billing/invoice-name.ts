import type { Invoice } from '@/lib/api/billing';

/** What an invoice is called: its number, or its title for the few that have none. */
export const numberOf = ({ number, title }: Pick<Invoice, 'number' | 'title'>): string =>
  number ?? title;
