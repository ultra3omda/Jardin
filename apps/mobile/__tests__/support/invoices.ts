/** Invoices as the API answers them, for the screens of the direction and of the parents. */
import { asWritten } from '@ecole-saas/shared';

/** The number of the invoice `i1` as Arabic sentences hold it: its two halves stay in order. */
export const NUMBER_IN_ARABIC = asWritten('2027-000001', 'ar');

export const paymentOf = (id: string, amount: number, rest: object = {}) => ({
  id,
  amount,
  method: 'cash',
  reference: null,
  paidAt: '2027-01-12T09:00:00.000Z',
  ...rest,
});

/** 150 dinars for the canteen of a pupil, nothing paid yet. */
export const invoiceOf = (id: string, rest: object = {}) => ({
  id,
  number: `2027-00000${id.slice(1)}`,
  studentName: 'لينا بن علي',
  className: 'السنة الأولى أ',
  title: 'معلوم جانفي',
  amount: 150,
  paidAmount: 0,
  balance: 150,
  currency: 'TND',
  status: 'PENDING',
  isOverdue: false,
  dueDate: '2027-01-31T00:00:00.000Z',
  payments: [] as object[],
  ...rest,
});

/** The same, with 50 dinars received. */
export const partPaid = (id: string, rest: object = {}) =>
  invoiceOf(id, {
    status: 'PARTIAL',
    paidAmount: 50,
    balance: 100,
    payments: [paymentOf('p1', 50)],
    ...rest,
  });
