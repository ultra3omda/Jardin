/** The page that gives a fee, on a school with a few fees and classes. */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { FeeAssignmentPreview, FeeType } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';

import AssignFeePage from '../page';

export const TUITION: FeeType = {
  id: 'f1',
  name: 'Scolarité',
  category: 'STANDARD',
  defaultAmount: 80,
  recurrence: 'MONTHLY',
  level: null,
  schoolYear: '2026-2027',
  active: true,
  assignedCount: 0,
};
const fees: FeeType[] = [
  TUITION,
  { ...TUITION, id: 'f2', name: 'Livres', recurrence: 'ONCE', defaultAmount: 30, level: 'cp' },
  { ...TUITION, id: 'f3', name: 'Ancienne cantine', active: false },
  { ...TUITION, id: 'f0', schoolYear: '2025-2026', recurrence: 'TERM' },
];
const classes = [
  { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CP B', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c3', name: 'CE1 A', level: 'CE1', schoolYear: '2026-2027' },
  { id: 'c0', name: 'CP A', level: 'CP', schoolYear: '2024-2025' },
];

export const pupil = (id: string, name: string, className = 'CP A') => ({ id, name, className });
export const PREVIEW: FeeAssignmentPreview = {
  students: Array.from({ length: 25 }, (_, i) => pupil(`s${i}`, `Élève numéro ${i + 1}`)),
  alreadyAssigned: 0,
  cancelledBefore: [],
  perStudent: {
    total: 800,
    installments: Array.from({ length: 10 }, (_, i) => ({
      label: `Tranche ${i + 1}`,
      dueDate: `2026-${String(i + 1).padStart(2, '0')}-05`,
      amount: 80,
    })),
  },
};

type Routes = Parameters<typeof fakeSchoolRoutes>[0];
type Sent = ReturnType<typeof fakeSchoolRoutes>;
export const CHECK = '/api/billing/fee-assignments/preview';
export const ASSIGN = '/api/billing/fee-assignments/bulk';

export function open(routes: Routes = {}) {
  signIn('SCHOOL_ADMIN');
  const sent = fakeSchoolRoutes({
    'GET /api/billing/fee-types': () => fees,
    'GET /api/classes': () => ({ items: classes, total: classes.length }),
    [`POST ${CHECK}`]: () => PREVIEW,
    [`POST ${ASSIGN}`]: () => ({ created: 25, skipped: 0, cancelled: 0 }),
    ...routes,
  });
  renderScreen(<AssignFeePage />);
  return { sent, user: userEvent.setup() };
}

export const bodies = (sent: Sent, path: string) =>
  sent.filter((request) => request.path === path).map(({ body }) => body);
export const said = () => useToastStore.getState().toasts.map(({ message }) => message);
export const go = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Continuer' }));

export async function choose(
  user: ReturnType<typeof userEvent.setup>,
  feeId = 'f1',
  classId?: string,
) {
  await user.selectOptions(await screen.findByLabelText(/^Frais/), feeId);
  if (classId) await user.selectOptions(screen.getByLabelText(/^Classe/), classId);
}
