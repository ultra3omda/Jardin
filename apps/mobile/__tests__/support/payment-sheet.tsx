/** The sheet where the direction records what the family of Lina has just paid. */
import { json } from '@/lib/test-utils/fake-api';
import { listOf, type Routes } from './in-language';
import { partPaid, paymentOf } from './invoices';
import { LIST, READ, openIn } from './school-invoices';

export const PAY = 'POST /api/billing/invoices/i1/payments';
const RECORD = 'Encaisser un paiement pour Lina, Facture 2027-000001';

/** 150 dinars, of which 50 are received. */
export const lina = (rest: object = {}) => partPaid('i1', { studentName: 'Lina', ...rest });

/** The same, settled by one more payment. */
export const paid = (payment: object, rest: object = {}) =>
  lina({
    paidAmount: 150,
    balance: 0,
    status: 'PAID',
    payments: [paymentOf('p1', 50), payment],
    ...rest,
  });

export async function openPayment(routes: Routes = {}) {
  const screen = await openIn('fr', {
    [LIST]: () => listOf(lina()),
    [READ]: () => json(200, lina()),
    ...routes,
  });
  await screen.press(RECORD);
  return screen;
}
