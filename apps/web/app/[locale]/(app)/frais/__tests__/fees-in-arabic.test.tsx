import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import {
  FEE_CATEGORIES,
  FEE_RECURRENCES,
  type FeeAssignment,
  type FeeAssignmentStatus,
  type FeeType,
} from '@/lib/api/fees';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import FeeAssignmentsPage from '../affectation/page';
import FeeTypesPage from '../types/page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const TUITION: FeeType = {
  id: 'f1',
  name: 'معاليم الدراسة',
  category: 'STANDARD',
  defaultAmount: 80,
  recurrence: 'MONTHLY',
  level: 'الأولى',
  schoolYear: '2026-2027',
  active: true,
  assignedCount: 12,
};
const fees: FeeType[] = [
  ...FEE_RECURRENCES.map((recurrence, i) => ({
    ...TUITION,
    id: recurrence,
    recurrence,
    assignedCount: i,
  })),
  ...FEE_CATEGORIES.map((category) => ({
    ...TUITION,
    id: category,
    category,
    level: null,
    schoolYear: '2025-2026',
    active: false,
  })),
];
const classes = [{ id: 'c1', name: 'الأولى أ', level: 'الأولى', schoolYear: '2026-2027' }];

const instalment = { label: 'القسط 1', dueDate: '2026-10-05', amount: 100 };
const OWED: FeeAssignment = {
  id: 'free',
  studentId: 's1',
  studentName: 'لينا بن علي',
  studentLeft: false,
  classId: 'c1',
  className: 'الأولى أ',
  feeTypeId: 'f1',
  feeName: 'معاليم الدراسة',
  schoolYear: '2026-2027',
  status: 'DUE',
  totalAmount: 400,
  paidAmount: 0,
  balance: 400,
  untrackedAdvance: 0,
  installments: [{ ...instalment, id: 'n1', left: 100, invoiceId: null }],
};
const PAID_IN_PART: FeeAssignment = {
  ...OWED,
  id: 'paid',
  studentLeft: true,
  status: 'PARTIAL',
  paidAmount: 140,
  untrackedAdvance: 50,
  installments: [100, 40, 0].map((left, i) => ({
    ...instalment,
    id: `n${i}`,
    dueDate: `2026-1${i}-05`,
    left,
    invoiceId: 'i1',
  })),
};
const INVOICED: FeeAssignment = {
  ...OWED,
  id: 'invoiced',
  installments: [{ ...instalment, id: 'n9', left: 100, invoiceId: 'i9' }],
};
const others: FeeAssignmentStatus[] = ['PAID', 'CANCELLED'];
const owed: FeeAssignment[] = [
  OWED,
  INVOICED,
  PAID_IN_PART,
  { ...OWED, id: 'scholarship', status: 'PAID', totalAmount: 0, installments: [] },
  ...others.map((status) => ({ ...OWED, id: status, status })),
];

const direction = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/billing/fee-types': () => fees,
    '/api/billing/fee-assignments': () => ({ items: owed, total: 40 }),
    '/api/classes': () => ({ items: classes, total: 1 }),
  },
} as const;

/** The buttons of the first line: change, deactivate, delete. The page has one before them. */
const catalogue = { ...direction, page: () => <FeeTypesPage /> };
const [NEW, EDIT, , DELETE_UNUSED, , , DELETE] = [0, 1, 2, 3, 4, 5, 6];

readsInArabic('A new fee, sent without anything', {
  ...catalogue,
  open: async (user: UserEvent) => sendAsItIs(user, await openWindow(user, NEW)),
});

readsInArabic('A fee being changed', {
  ...catalogue,
  open: async (user: UserEvent) => openWindow(user, EDIT),
});

readsInArabic('A fee that nobody has, about to be deleted', {
  ...catalogue,
  open: async (user: UserEvent) => openWindow(user, DELETE_UNUSED),
});

readsInArabic('A fee that pupils have, about to be deleted', {
  ...catalogue,
  open: async (user: UserEvent) => openWindow(user, DELETE),
});

readsInArabic('The catalogue, closed to a teacher', { ...catalogue, role: 'TEACHER' });

/** Two buttons a line: change the amount, take the fee back. */
const assignments = { ...direction, page: () => <FeeAssignmentsPage /> };
const amountOf = (line: number) => 2 * line;
const takeBackOf = (line: number) => amountOf(line) + 1;

readsInArabic('What a pupil owes, sent without an amount', {
  ...assignments,
  open: async (user: UserEvent) => {
    const dialog = await openWindow(user, amountOf(2));
    await user.clear(dialog.getByRole('textbox'));
    await sendAsItIs(user, dialog);
  },
});

for (const [line, what] of ['is not invoiced', 'is invoiced', 'is paid in part'].entries()) {
  readsInArabic(`A fee that ${what}, about to be taken back`, {
    ...assignments,
    open: async (user: UserEvent) => openWindow(user, takeBackOf(line)),
  });
}

readsInArabic('A scholarship', {
  ...assignments,
  open: async (user: UserEvent) => openWindow(user, amountOf(3)),
});
