/** What the pupils of a school owe, and the page that shows it. */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { FeeInvoice, FeeInvoices } from '@/lib/api/fee-invoices';
import type { FeeAssignment, FeeInstalment } from '@/lib/api/fees';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';

import FeeAssignmentsPage from '../page';

const instalment = (id: string, changes: Partial<FeeInstalment> = {}): FeeInstalment => ({
  id,
  label: `Échéance ${id}`,
  dueDate: `2026-0${id}-05`,
  amount: 100,
  left: 100,
  invoiceId: null,
  ...changes,
});

export const OWED: FeeAssignment = {
  id: 'a1',
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  studentLeft: false,
  classId: 'c1',
  className: 'CP A',
  feeTypeId: 'f1',
  feeName: 'Scolarité',
  schoolYear: '2026-2027',
  status: 'DUE',
  totalAmount: 300,
  paidAmount: 0,
  balance: 300,
  untrackedAdvance: 0,
  installments: [instalment('1'), instalment('2'), instalment('3')],
};
/** The first instalment is invoiced, and nothing is paid. */
export const INVOICED: FeeAssignment = {
  ...OWED,
  installments: [instalment('1', { invoiceId: 'i1' }), instalment('2'), instalment('3')],
};
export const PAID_IN_PART: FeeAssignment = {
  ...INVOICED,
  status: 'PARTIAL',
  paidAmount: 40,
  balance: 260,
  installments: [instalment('1', { invoiceId: 'i1', left: 60 }), instalment('2'), instalment('3')],
};

/** `i1`, the invoice 2026-000121: nothing is paid on it. */
export const invoice = (place: number, changes: Partial<FeeInvoice> = {}): FeeInvoice => ({
  id: `i${place}`,
  number: `2026-00012${place}`,
  title: 'Frais de septembre',
  canBeCancelled: true,
  ...changes,
});
/** What the API says of the invoices of a fee. */
export const onInvoices = (changes: Partial<FeeInvoices> = {}): FeeInvoices => ({
  invoices: [invoice(1)],
  otherFees: [],
  paidAmount: 0,
  lowestAmount: 0,
  parentsTold: false,
  ...changes,
});

export type Routes = Parameters<typeof fakeSchoolRoutes>[0];
export type Sent = ReturnType<typeof fakeSchoolRoutes>;
const LIST = 'GET /api/billing/fee-assignments';

export function open(owed: () => FeeAssignment[], routes: Routes = {}) {
  signIn('SCHOOL_ADMIN');
  const sent = fakeSchoolRoutes({
    [LIST]: () => ({ items: owed(), total: owed().length }),
    'GET /api/billing/fee-types': () => [
      { id: 'f1', name: 'Scolarité', schoolYear: '2026-2027', active: true },
      { id: 'f0', name: 'Scolarité', schoolYear: '2025-2026', active: false },
    ],
    'GET /api/classes': () => ({
      items: [{ id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' }],
      total: 1,
    }),
    ...routes,
  });
  renderScreen(<FeeAssignmentsPage />);
  return { sent, user: userEvent.setup() };
}

/** Opens a window of the line of a pupil: « Retirer le frais », « Modifier le montant ». */
export async function ask(
  user: ReturnType<typeof userEvent.setup>,
  action: string,
  whose = OWED.studentName,
) {
  await user.click(await inMenu(user, action, `${whose}, Scolarité`));
  return within(await screen.findByRole('dialog'));
}

/** What a window says under its title, as it is seen. */
export function saidIn(dialog: Awaited<ReturnType<typeof ask>>): string {
  const text = dialog.getByRole('status').cloneNode(true) as HTMLElement;
  text.querySelectorAll('.sr-only').forEach((unseen) => unseen.remove());
  return text.textContent!.replace(/\s+/g, ' ').trim();
}

export const said = () => useToastStore.getState().toasts.map(({ message }) => message);
export const writes = (sent: Sent) =>
  sent.filter(({ method }) => method !== 'GET').map(({ method, path }) => `${method} ${path}`);
/** How many times the page asked for its list. */
export const readings = (sent: Sent) =>
  sent.filter(({ method, path }) => `${method} ${path}` === LIST).length;
