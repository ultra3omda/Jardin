import { screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { anAccount } from '@/components/accounts/__tests__/an-account';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import HrPage from '../page';
import { aContract, allOf, ofLeila, ofSami } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const RAISES = [
  { id: 's1', effectiveOn: '2026-11-01', baseSalary: '1300' },
  { id: 's2', effectiveOn: '2099-01-01', baseSalary: '1400' },
];

const contracts = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/teachers': () => allOf(anAccount('leila', 'ليلى', { lastName: 'منصور', email: '1@2.3' })),
    '/api/users/staff': () => allOf(),
    '/api/hr/contracts': () =>
      allOf(
        aContract({ ...ofLeila, salarySteps: RAISES }),
        aContract({
          id: 'c2',
          ...ofSami,
          type: 'VACATAIRE',
          status: 'ENDED',
          endDate: '2026-11-30T00:00:00.000Z',
        }),
        aContract({ id: 'c3', ...ofLeila, type: 'CDD', startDate: '2099-01-01T00:00:00.000Z' }),
      ),
    '/api/hr/contracts/contract-1': () => refuse(400, { code: 'END_BEFORE_START' }),
  },
  page: () => {
    goTo('/ar/hr?tab=contracts');
    return <HrPage />;
  },
} as const;

/** What can be asked about a contract that runs, in this order. */
const [CORRECT, RAISE, END, DELETE] = [0, 1, 2, 3];
const ask = async (user: UserEvent, name: RegExp, question: number) => {
  const [row] = await screen.findAllByRole('row', { name });
  await chooseByPlace(user, question, { inside: row });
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

readsInArabic('A salary about to change, without a day nor an amount', {
  ...contracts,
  open: async (user) => sendAsItIs(user, await ask(user, /ليلى/, RAISE)),
});

readsInArabic('A new salary that is refused, and a change that is not removed', {
  ...contracts,
  routes: {
    ...contracts.routes,
    '/api/hr/contracts/contract-1/salary-steps': () =>
      refuse(400, { code: 'SALARY_DAY_OUTSIDE_CONTRACT' }),
    '/api/hr/contracts/contract-1/salary-steps/s1': () =>
      refuse(404, { code: 'SALARY_CHANGE_NOT_FOUND' }),
  },
  open: async (user) => {
    const dialog = await ask(user, /ليلى/, RAISE);
    const [remove] = dialog.getAllByRole('button', { name: /2026/ }) as [HTMLElement];
    await user.click(remove);
    await dialog.findByRole('alert');
    await user.type(dialog.getByRole('textbox'), '1500');
    await user.type(
      dialog.getByLabelText(/^(ابتداءً من|À compter du)/, { selector: 'input' }),
      '2027-02-01',
    );
    await sendAsItIs(user, dialog);
    return waitFor(() => expect(dialog.getAllByRole('alert')).toHaveLength(2));
  },
});

readsInArabic('A day that is not in the contract', {
  ...contracts,
  open: async (user) => {
    const dialog = await ask(user, /ليلى/, RAISE);
    await user.type(
      dialog.getByLabelText(/^(ابتداءً من|À compter du)/, { selector: 'input' }),
      '2026-09-01',
    );
    return sendAsItIs(user, dialog);
  },
});

readsInArabic('A contract about to be ended', {
  ...contracts,
  open: async (user) => ask(user, /ليلى/, END),
});

readsInArabic('A contract ended without a reason', {
  ...contracts,
  open: async (user) => sendAsItIs(user, await ask(user, /ليلى/, END)),
});

/** Every line a contract can say of itself, each on one of them. */
const TOLD = [
  aContract({ ...ofLeila, type: 'CDD', weeklyHours: null, fixedTermReason: 'SEASONAL' }),
  aContract({ ...ofSami, id: 'c2', status: 'ENDED', endedOn: '2026-11-30', endReason: 'DEATH' }),
  aContract({ ...ofSami, id: 'c3', endedOn: '2099-01-31', endReason: 'RETIREMENT' }),
  aContract({ ...ofLeila, id: 'c4', payBasis: 'HOURLY', trialEndDate: '2098-12-31' }),
];

readsInArabic('What contracts say of their terms', {
  ...contracts,
  routes: { ...contracts.routes, '/api/hr/contracts': () => allOf(...TOLD) },
});

readsInArabic('A contract for a fixed term, without its reason', {
  ...contracts,
  routes: { ...contracts.routes, '/api/hr/contracts': () => allOf(aContract(ofLeila)) },
  open: async (user) => {
    const dialog = await ask(user, /ليلى/, CORRECT);
    await user.selectOptions(dialog.getAllByRole('combobox')[1] as HTMLElement, 'CDD');
    return sendAsItIs(user, dialog);
  },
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
