import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect, vi } from 'vitest';

import { anAccount } from '@/components/accounts/__tests__/an-account';
import { MyLeaves } from '@/components/hr/my-leaves';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { ONESELF } from '@/lib/validation/hr.schemas';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, press, sendAsItIs } from '@/lib/test-utils/without-words';

import HrPage from '../page';
import { aLeave, allOf, ofLeila, ofSami } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const asked = { ...ofLeila, reason: 'زواج أختي' };
const oneDay = { startDate: '2027-01-04T00:00:00.000Z', endDate: '2027-01-04T00:00:00.000Z' };
const balance = (takenDays: number) => () => ({
  userId: 'leila',
  year: 2027,
  allowanceDays: 30,
  takenDays,
  remainingDays: 30 - takenDays,
});

const leaves = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/teachers': () => allOf(anAccount('leila', 'ليلى', { lastName: 'منصور', email: '1@2.3' })),
    '/api/users/staff': () => allOf(),
    '/api/hr/leaves': () =>
      allOf(
        aLeave(asked),
        aLeave({ id: 'l2', ...ofSami, type: 'SICK', status: 'APPROVED', reason: null }),
        aLeave({ ...asked, id: 'l3', type: 'UNPAID', status: 'REJECTED', reviewNote: 'امتحانات' }),
        aLeave({ ...asked, id: 'l4', type: 'OTHER', status: 'CANCELLED', ...oneDay }),
        // Asked by the person who reads the page: somebody else has to answer.
        aLeave({ ...asked, id: 'l5', userId: 'user-SCHOOL_ADMIN' }),
      ),
    '/api/hr/leaves/balance': balance(12),
  },
  page: () => {
    goTo('/ar/hr?tab=leaves');
    return <HrPage />;
  },
} as const;

/** What can be asked about a leave that waits for its answer, in this order. */
const [APPROVE, REFUSE, CANCEL] = [0, 1, 2];
const ask = async (user: UserEvent, name: RegExp, question: number) => {
  const [row] = await screen.findAllByRole('row', { name });
  await user.click(within(row).getAllByRole('button')[question] as HTMLElement);
  return within(await screen.findByRole('dialog'));
};

readsInArabic('The leave of the staff', leaves);

readsInArabic('The leave of the staff, when none is refused', {
  ...leaves,
  routes: {
    ...leaves.routes,
    '/api/hr/leaves': ({ searchParams }) =>
      searchParams.get('status') ? allOf() : allOf(aLeave(asked)),
  },
  open: async (user) => {
    await user.selectOptions(await screen.findByRole('combobox'), 'REJECTED');
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull());
  },
});

readsInArabic('A request for leave without its days', {
  ...leaves,
  open: async (user) => {
    const dialog = await openWindow(user, 0);
    await user.selectOptions(dialog.getAllByRole('combobox')[0] as HTMLElement, ONESELF);
    await dialog.findByText(/2027/);
    await sendAsItIs(user, dialog);
  },
});

readsInArabic('A paid leave to approve, that goes beyond what is allowed', {
  ...leaves,
  routes: { ...leaves.routes, '/api/hr/leaves/balance': balance(31) },
  open: async (user) => (await ask(user, /ليلى/, APPROVE)).findByText(/31|30/),
});

readsInArabic('A leave refused without a reason', {
  ...leaves,
  open: async (user) => sendAsItIs(user, await ask(user, /ليلى/, REFUSE)),
});

readsInArabic('A request for leave about to be cancelled', {
  ...leaves,
  open: async (user) => ask(user, /ليلى/, CANCEL),
});

readsInArabic('A leave about to be cancelled once approved', {
  ...leaves,
  open: async (user) => ask(user, /سامي/, 0),
});

const mine = {
  role: 'TEACHER',
  routes: { ...leaves.routes, '/api/hr/leaves': () => allOf(aLeave(asked)) },
  page: () => <MyLeaves />,
} as const;

readsInArabic('The leave of an employee', {
  ...mine,
  routes: leaves.routes,
});

readsInArabic('A leave that an employee asks for, and that is refused at once', {
  ...mine,
  routes: { ...mine.routes, '/api/hr/leaves/balance': () => refuse(503) },
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('A leave that an employee takes back', {
  ...mine,
  open: async (user) => {
    await press(user, 1);
    await screen.findByRole('dialog');
  },
});
