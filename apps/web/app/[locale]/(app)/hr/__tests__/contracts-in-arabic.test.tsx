import { screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { anAccount } from '@/components/accounts/__tests__/an-account';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import HrPage from '../page';
import { aContract, allOf } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const LEILA = { userId: 'leila', employeeName: 'ليلى منصور', employeeActive: true };
const SAMI = { userId: 'sami', employeeName: 'سامي منصور', employeeActive: false };

const contracts = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/teachers': () => allOf(anAccount('leila', 'ليلى', { lastName: 'منصور', email: '1@2.3' })),
    '/api/users/staff': () => allOf(),
    '/api/hr/contracts': () =>
      allOf(
        aContract(LEILA),
        aContract({
          id: 'c2',
          ...SAMI,
          type: 'VACATAIRE',
          status: 'ENDED',
          endDate: '2026-11-30T00:00:00.000Z',
        }),
        aContract({ id: 'c3', ...LEILA, type: 'CDD', startDate: '2099-01-01T00:00:00.000Z' }),
      ),
    '/api/hr/contracts/contract-1': () => refuse(400, { code: 'END_BEFORE_START' }),
  },
  page: () => {
    goTo('/ar/hr?tab=contracts');
    return <HrPage />;
  },
} as const;

/** What can be asked about a contract that runs, in this order. */
const [CORRECT, END, DELETE] = [0, 1, 2];
const ask = async (user: UserEvent, name: RegExp, question: number) => {
  const [row] = await screen.findAllByRole('row', { name });
  await user.click(within(row).getAllByRole('button')[question] as HTMLElement);
  return within(await screen.findByRole('dialog'));
};

readsInArabic('The contracts of the staff', contracts);

readsInArabic('A contract without a salary', {
  ...contracts,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('A contract for somebody the page could not load', {
  ...contracts,
  routes: { ...contracts.routes, '/api/users/staff': () => refuse(503) },
  open: async (user) => (await openWindow(user, 0)).findByRole('alert'),
});

readsInArabic('A salary finer than a millime, for half an hour', {
  ...contracts,
  open: async (user) => {
    const dialog = await ask(user, /ليلى/, CORRECT);
    const [salary, hours] = dialog.getAllByRole('textbox') as [HTMLElement, HTMLElement];
    await user.type(salary, '٫1234');
    await user.type(hours, '٫5');
    return sendAsItIs(user, dialog);
  },
});

readsInArabic('A contract that is over, and whose end is refused', {
  ...contracts,
  routes: {
    ...contracts.routes,
    '/api/hr/contracts/c2': () => refuse(400, { code: 'END_BEFORE_START' }),
  },
  open: async (user) => {
    const dialog = await ask(user, /سامي/, CORRECT);
    await user.type(dialog.getAllByRole('textbox')[0] as HTMLElement, '9');
    return sendAsItIs(user, dialog);
  },
});

readsInArabic('A contract about to be ended', {
  ...contracts,
  open: async (user) => ask(user, /ليلى/, END),
});

readsInArabic('A contract about to be deleted', {
  ...contracts,
  open: async (user) => ask(user, /ليلى/, DELETE),
});

afterEach(closeSchool);

it('offers the employees in the order of the alphabet of the page', async () => {
  signIn('SCHOOL_ADMIN');
  fakeSchoolApi({
    ...contracts.routes,
    '/api/users/staff': () => allOf(anAccount('amine', 'Amine'), anAccount('amin', 'أمين')),
  });
  renderScreen(contracts.page(), 'ar');

  const dialog = await openWindow(userEvent.setup(), 0);
  const [employees] = dialog.getAllByRole('combobox') as [HTMLElement];
  await within(employees).findByRole('option', { name: /Amine/ });

  const offered = within(employees).getAllByRole('option').slice(1);
  expect(offered.map(({ textContent }) => textContent?.split(' ')[0])).toEqual([
    'أمين',
    'ليلى',
    'Amine',
  ]);
});
