import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect, vi } from 'vitest';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import type { FeeInvoices } from '@/lib/api/fee-invoices';
import {
  FEE_CATEGORIES,
  FEE_RECURRENCES,
  type FeeAssignment,
  type FeeAssignmentPreview,
  type FeeAssignmentStatus,
  type FeeType,
} from '@/lib/api/fees';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import AssignFeePage from '../affectation/new/page';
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

const onInvoices: FeeInvoices = {
  invoices: ['7', '8', '9'].map((place) => ({
    id: `i${place}`,
    number: `2026-00012${place}`,
    title: 'معاليم الدراسة',
    canBeCancelled: true,
  })),
  otherFees: [{ feeName: 'المطعم المدرسي', amount: 90 }],
  paidAmount: 0,
  lowestAmount: 0,
  parentsTold: true,
};

const direction = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/billing/fee-types': () => fees,
    '/api/billing/fee-assignments': () => ({ items: owed, total: 40 }),
    '/api/billing/fee-assignments/invoiced/invoices': () => onInvoices,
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

for (const [line, what] of ['is not invoiced', 'is invoiced'].entries()) {
  readsInArabic(`A fee that ${what}, about to be taken back`, {
    ...assignments,
    open: async (user: UserEvent) => openWindow(user, takeBackOf(line)),
  });
}

readsInArabic('What the invoices of a fee that was taken back asked for besides', {
  ...assignments,
  routes: {
    ...direction.routes,
    '/api/billing/fee-assignments/invoiced/cancel': () => ({
      invoices: 3,
      leftToInvoice: 90,
      lateToInvoice: 30,
    }),
  },
  open: async (user: UserEvent) => {
    const dialog = await openWindow(user, takeBackOf(1));
    await waitFor(() => expect(dialog.getAllByRole('button')).toHaveLength(2));
    await user.click(dialog.getAllByRole('button').at(-1)!);
    expect(await screen.findByText(/90,000/)).toHaveTextContent('لينا بن علي');
  },
});

/** Three instalments of 100 are on the third line. */
const received = { ...onInvoices.invoices[0]!, id: 'i6', canBeCancelled: false };
const held: Record<string, Partial<FeeInvoices>> = {
  'has invoices that nobody paid': {
    invoices: [received, ...onInvoices.invoices],
    paidAmount: 100,
    lowestAmount: 100,
  },
  'is paid in part': { invoices: [received], paidAmount: 40, lowestAmount: 100 },
  'has a payment for another fee on its invoice': { invoices: [received], lowestAmount: 300 },
};

for (const [what, read] of Object.entries(held)) {
  const paidInvoices = () => ({ ...onInvoices, ...read });
  readsInArabic(`A fee that ${what}, which stays`, {
    ...assignments,
    routes: { ...direction.routes, '/api/billing/fee-assignments/paid/invoices': paidInvoices },
    open: async (user: UserEvent) => openWindow(user, takeBackOf(2)),
  });
}

readsInArabic('An amount under what is invoiced', {
  ...assignments,
  routes: {
    ...direction.routes,
    '/api/billing/fee-assignments/paid': () =>
      refuse(409, {
        ...onInvoices,
        code: 'FEE_AMOUNT_BELOW_INVOICED',
        invoicedAmount: 300,
        lowestAmount: 100,
      }),
  },
  open: async (user: UserEvent) => {
    const dialog = await openWindow(user, amountOf(2));
    await user.type(dialog.getByRole('textbox'), '{Control>}a{/Control}50');
    await sendAsItIs(user, dialog);
    expect(dialog.getAllByRole('link')).toHaveLength(3);
  },
});

/** After an Arabic word in the same text, a browser shows 2026-2027 as 2027-2026. */
const YEAR_TURNED_ROUND = /[\u0621-\u064A][^A-Za-z]*\d{4}-\d{4}/;

function expectYearsInOrder() {
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const turnedRound: string[] = [];
  while (texts.nextNode()) {
    const text = texts.currentNode.nodeValue!;
    if (YEAR_TURNED_ROUND.test(text)) turnedRound.push(text);
  }
  expect(turnedRound).toEqual([]);
  expect(document.body).toHaveTextContent(/\d{4}-\d{4}/);
}

readsInArabic('A scholarship', {
  ...assignments,
  open: async (user: UserEvent) => {
    await openWindow(user, amountOf(3));
    expectYearsInOrder();
  },
});

const pupils = ['لينا بن علي', 'نور الطرابلسي'].map((name, i) => ({
  id: `s${i}`,
  name,
  className: 'الأولى أ',
}));
const PREVIEW: FeeAssignmentPreview = {
  students: pupils,
  alreadyAssigned: 3,
  cancelledBefore: pupils,
  perStudent: { total: 200, installments: [instalment, { ...instalment, label: 'القسط 2' }] },
};
const giving = {
  ...direction,
  routes: {
    ...direction.routes,
    '/api/billing/fee-types': () => fees.map((fee) => ({ ...fee, active: true })),
    '/api/billing/fee-assignments/preview': () => PREVIEW,
  },
  page: () => <AssignFeePage />,
};
const choose = async (user: UserEvent, place: number, value: string) =>
  user.selectOptions((await screen.findAllByRole('combobox'))[place]!, value);
const send = async (user: UserEvent) => user.click(screen.getAllByRole('button').at(-1)!);

for (const recurrence of FEE_RECURRENCES) {
  readsInArabic(`A fee to assign, due ${recurrence}, without a date`, {
    ...giving,
    open: async (user: UserEvent) => {
      await choose(user, 0, recurrence);
      await choose(user, 1, '');
      await user.clear(document.querySelector('input[type="date"]')!);
      await send(user);
      await screen.findAllByRole('alert');
    },
  });
}

readsInArabic('A fee whose year has no class', {
  ...giving,
  open: async (user: UserEvent) => {
    await choose(user, 0, 'DIVERS');
    expectYearsInOrder();
  },
});

readsInArabic('What an assignment comes to', {
  ...giving,
  open: async (user: UserEvent) => {
    await choose(user, 0, 'MONTHLY');
    await send(user);
    within(await screen.findByRole('table')).getAllByRole('row');
    expectYearsInOrder();
  },
});

for (const [what, preview] of [
  ['nobody', { ...PREVIEW, students: [], cancelledBefore: [] }],
  ['a scholarship', { ...PREVIEW, perStudent: { total: 0, installments: [] } }],
] as const) {
  readsInArabic(`An assignment that comes to ${what}`, {
    ...giving,
    routes: { ...giving.routes, '/api/billing/fee-assignments/preview': () => preview },
    open: async (user: UserEvent) => {
      await choose(user, 0, 'MONTHLY');
      await send(user);
      await screen.findByRole('heading', { level: 2 });
    },
  });
}
