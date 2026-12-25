import type { Invoice } from '../api/billing';
import { sumOf } from './millimes';

/** What a family still has to pay. Of an invoice paid in part, only the rest counts. */
export const sumOutstanding = (invoices: Pick<Invoice, 'balance'>[]): number =>
  sumOf(invoices.map(({ balance }) => balance));
