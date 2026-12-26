import { screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { ComponentProps } from 'react';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { UnpaidInstalment } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';

import UnpaidPage from '../page';

export const LINA: UnpaidInstalment = {
  installmentId: 'n1',
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  studentLeft: false,
  className: 'CP A',
  schoolYear: '2026-2027',
  feeName: 'Scolarité',
  label: 'Tranche 1',
  dueDate: '2026-10-05T00:00:00.000Z',
  amount: 80,
  installmentAmount: 80,
  invoiceId: null,
};
export const LINA_NEXT: UnpaidInstalment = { ...LINA, installmentId: 'n2', label: 'Tranche 2' };
/** Invoiced, and paid in part. */
export const NOUR: UnpaidInstalment = {
  ...LINA,
  installmentId: 'n3',
  studentId: 's2',
  studentName: 'Nour Trabelsi',
  amount: 30,
  invoiceId: 'i1',
};

type Routes = Parameters<typeof fakeSchoolRoutes>[0];
type Address = ComponentProps<typeof UnpaidPage>['searchParams'];
type Sent = ReturnType<typeof fakeSchoolRoutes>;
export const INVOICE = '/api/billing/unpaid/invoice';
export const REMIND = '/api/billing/unpaid/remind';

/** Opens the page as the director of a school. Returns the requests it sends. */
export function open(unpaid: () => UnpaidInstalment[], routes: Routes = {}, address?: Address) {
  signIn('SCHOOL_ADMIN');
  const sent = fakeSchoolRoutes({
    'GET /api/billing/unpaid': unpaid,
    'GET /api/billing/fee-types': () => [
      { id: 'f1', name: 'Scolarité', schoolYear: '2026-2027' },
      { id: 'f0', name: 'Scolarité', schoolYear: '2025-2026' },
    ],
    'GET /api/classes': () => ({
      items: [{ id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' }],
      total: 1,
    }),
    ...routes,
  });
  const page = renderScreen(<UnpaidPage searchParams={address} />);
  return { sent, user: userEvent.setup(), page };
}

export const rowOf = async (name: RegExp) => within(await screen.findByRole('row', { name }));
/** The query of the last list it read. */
export const asked = (sent: Sent) =>
  Object.fromEntries(sent.filter(({ path }) => path === '/api/billing/unpaid').at(-1)!.query);
export const sentTo = (sent: Sent, to: string) =>
  sent.filter(({ path }) => path === to).map(({ body }) => body);
export const said = () => useToastStore.getState().toasts.map(({ message }) => message);
/** What the page says once it has acted, until it is closed. */
export const news = async () =>
  within(await screen.findByRole('status', { name: 'Résultat' }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent);
export const confirm = async (user: UserEvent, name: string) =>
  user.click(within(await screen.findByRole('dialog')).getByRole('button', { name }));

export function close(): void {
  closeSchool();
  useToastStore.getState().clear();
}
