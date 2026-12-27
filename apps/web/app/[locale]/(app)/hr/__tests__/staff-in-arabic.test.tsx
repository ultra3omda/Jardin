import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { anAccount, closed } from '@/components/accounts/__tests__/an-account';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import HrPage from '../page';
import { aContract, aLeave, allOf } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const NAME = { lastName: 'منصور', email: '30@10.9', role: 'STAFF' } as const;
const LEILA = anAccount('leila', 'ليلى', NAME);

const staff = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/users/staff': () => allOf(LEILA, anAccount('sami', 'سامي', { ...NAME, ...closed })),
    '/api/hr/contracts': () =>
      allOf(
        aContract(),
        aContract({ id: 'c2', type: 'TEMPS_PARTIEL', startDate: '2099-01-01T00:00:00.000Z' }),
      ),
    '/api/hr/leaves': () => allOf(aLeave()),
    '/api/users/staff/leila': () => refuse(409, { code: 'EMAIL_ALREADY_USED' }),
  },
  page: () => {
    goTo('/ar/hr');
    return <HrPage />;
  },
} as const;

/** What can be asked about her, in this order: correct, close. */
const [CORRECT, CLOSE] = [0, 1];
const ask = async (user: UserEvent, question: number) => {
  const row = await screen.findByRole('row', { name: /ليلى/ });
  await chooseByPlace(user, question, { inside: row });
  return within(await screen.findByRole('dialog'));
};

readsInArabic('The staff of a school', staff);

readsInArabic('A new employee without a name', {
  ...staff,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('An employee whose new address is taken', {
  ...staff,
  open: async (user) => sendAsItIs(user, await ask(user, CORRECT)),
});

readsInArabic('The account of an employee, with what stops when it is closed', {
  ...staff,
  open: async (user) => (await ask(user, CLOSE)).findByText(/2099/),
});

readsInArabic('The account of an employee who has asked for several leaves', {
  ...staff,
  routes: { ...staff.routes, '/api/hr/leaves': () => allOf(aLeave(), aLeave({ id: 'l2' })) },
  open: async (user) => ask(user, CLOSE),
});

readsInArabic('The account of an employee whose file cannot be read', {
  ...staff,
  routes: { ...staff.routes, '/api/hr/contracts': () => refuse(503) },
  open: async (user) => ask(user, CLOSE),
});

readsInArabic('The staff file, opened by somebody who does not keep it', {
  ...staff,
  role: 'TEACHER',
});
