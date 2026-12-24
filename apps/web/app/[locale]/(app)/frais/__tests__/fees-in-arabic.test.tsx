import type { UserEvent } from '@testing-library/user-event';

import { FEE_CATEGORIES, FEE_RECURRENCES, type FeeType } from '@/lib/api/fees';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import FeeTypesPage from '../types/page';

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

const direction = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/billing/fee-types': () => fees,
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
