import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { MOST_UNPAID, type Reminders, type UnpaidInstalment } from '@/lib/api/fees';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import UnpaidPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const FREE: UnpaidInstalment = {
  installmentId: 'n0',
  studentId: 's1',
  studentName: 'لينا بن علي',
  studentLeft: false,
  className: 'الأولى أ',
  schoolYear: '2026-2027',
  feeName: 'معاليم الدراسة',
  label: 'القسط 1',
  dueDate: '2026-10-05T00:00:00.000Z',
  amount: 80,
  installmentAmount: 80,
  invoiceId: null,
};
const PAID_IN_PART = { ...FREE, installmentId: 'n1', amount: 30, invoiceId: 'i1' };
const GONE = { ...FREE, installmentId: 'n2', studentId: 's2', studentLeft: true };
const reminders: Reminders = {
  sent: 3,
  withoutPhone: 1,
  outOfReach: [
    { id: 's1', name: 'لينا بن علي' },
    { id: 's2', name: 'نور الطرابلسي' },
  ],
  withoutParent: [
    { id: 's3', name: 'ياسين الغربي' },
    { id: 's4', name: 'سلمى العياري' },
  ],
  skipped: { recentlyReminded: 1, notDue: 11, left: 4 },
};

const unpaid = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/billing/unpaid': () => [FREE, PAID_IN_PART, GONE],
    '/api/billing/unpaid/invoice': () => ({
      invoices: 2,
      installments: 2,
      amount: 160,
      skipped: 1,
    }),
    '/api/billing/unpaid/remind': () => reminders,
    '/api/billing/fee-types': () => [
      { id: 'f1', name: 'معاليم الدراسة', schoolYear: '2026-2027' },
      { id: 'f0', name: 'معاليم الدراسة', schoolYear: '2025-2026' },
    ],
    '/api/classes': () => ({
      items: [{ id: 'c1', name: 'الأولى أ', level: 'الأولى', schoolYear: '2026-2027' }],
      total: 1,
    }),
  },
  page: () => <UnpaidPage />,
} as const;

/** Chooses every line, then what to do with them: 0 invoices them, 1 reminds the parents. */
async function ask(user: UserEvent, action: 0 | 1) {
  await user.click((await screen.findAllByRole('checkbox'))[0]!);
  const buttonsOf = (each: HTMLElement) => within(each).queryAllByRole('button');
  const bar = screen
    .getAllByRole('status')
    .map(buttonsOf)
    .find(({ length }) => length > 0)!;
  await user.click(bar[action]!);
  return within(await screen.findByRole('dialog'));
}
async function act(user: UserEvent, action: 0 | 1) {
  await user.click((await ask(user, action)).getAllByRole('button').at(-1)!);
  await screen.findAllByRole('listitem');
}

readsInArabic('What families owe', unpaid);
readsInArabic('What families owe, closed to a teacher', { ...unpaid, role: 'TEACHER' });

readsInArabic('What families will owe', {
  ...unpaid,
  open: async (user: UserEvent) => user.click(screen.getAllByRole('tab')[1]!),
});
readsInArabic('What families will owe, when it is nothing', {
  ...unpaid,
  routes: { ...unpaid.routes, '/api/billing/unpaid': () => [] },
  open: async (user: UserEvent) => user.click(screen.getAllByRole('tab')[1]!),
});
readsInArabic('More than a list holds', {
  ...unpaid,
  routes: {
    ...unpaid.routes,
    '/api/billing/unpaid': () =>
      Array.from({ length: MOST_UNPAID }, (_, i) => ({ ...FREE, installmentId: `n${i}` })),
  },
});

for (const [action, what] of [
  [0, 'to invoice'],
  [1, 'to remind parents of'],
] as const) {
  readsInArabic(`Instalments ${what}`, {
    ...unpaid,
    open: async (user: UserEvent) => ask(user, action),
  });
  readsInArabic(`What became of instalments ${what}`, {
    ...unpaid,
    open: async (user: UserEvent) => act(user, action),
  });
}
