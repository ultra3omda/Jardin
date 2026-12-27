import { screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { anAccount } from '@/components/accounts/__tests__/an-account';
import { MyPayslips } from '@/components/hr/my-payslips';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { CancelledPayslip, Payslip, PayslipLine } from '@/lib/api/hr';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import HrPage from '../page';
import { allOf, aPayslip, ofLeila, ofSami } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const PATH = '/api/hr/payslips';
const BONUS: PayslipLine = { id: 'line-1', label: 'منحة', kind: 'EARNING', amount: '50.5' };
const ADVANCE: PayslipLine = { id: 'line-2', label: 'سلفة', kind: 'DEDUCTION', amount: '90' };
const ISSUED = { status: 'ISSUED', issuedAt: '2026-11-30T16:00:00.000Z' } as const;
const replaced: CancelledPayslip = {
  reason: 'نسيان المنحة',
  issuedAt: ISSUED.issuedAt,
  cancelledAt: '2026-12-02T10:00:00.000Z',
  baseSalary: '1250.5',
  grossSalary: '1250.5',
  totalDeductions: '0',
  netSalary: '1250.5',
};

const draft = aPayslip({ ...ofLeila, components: [BONUS, ADVANCE], cancelledVersions: [replaced] });
const issued = aPayslip({ ...ofLeila, ...ISSUED, components: [BONUS] });
const cancelled = aPayslip({
  ...ofSami,
  ...ISSUED,
  status: 'CANCELLED',
  // The first one was cancelled as a draft: it has no day of issue.
  cancelledVersions: [{ ...replaced, issuedAt: null }, replaced],
});

/** A school with one payslip, on the list and in its window. */
const withOne = (payslip: Payslip) => ({
  '/api/teachers': () => allOf(anAccount('leila', 'ليلى', { lastName: 'منصور', email: '1@2.3' })),
  '/api/users/staff': () => allOf(),
  [PATH]: () => allOf(payslip),
  [`${PATH}/payslip-1`]: () => payslip,
});

const list = {
  role: 'SCHOOL_ADMIN',
  page: () => {
    goTo('/ar/hr?tab=payslips');
    return <HrPage />;
  },
} as const;

/** The only payslip of the list: its row, under the one of the headings. */
const onlyRow = async () => within(await screen.findByRole('table')).getAllByRole('row')[1];

/** Opens the payslip of the only row. */
async function openOne(user: UserEvent) {
  await user.click(await onlyRow());
  const dialog = within(await screen.findByRole('dialog'));
  await dialog.findByRole('table');
  return dialog;
}

/** Then asks for what one of its last buttons does: -1 is the last one. */
const ask = (place: number) => async (user: UserEvent) => {
  const dialog = await openOne(user);
  await user.click(dialog.getAllByRole('button').at(place) as HTMLElement);
  await vi.waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2));
  return within(screen.getAllByRole('dialog').at(-1) as HTMLElement);
};

readsInArabic('The payslips of the staff', {
  ...list,
  routes: {
    ...withOne(draft),
    [PATH]: () => allOf(draft, { ...issued, id: 'p2' }, { ...cancelled, id: 'p3' }),
  },
});

readsInArabic('A payslip to generate, without its month nor its employee', {
  ...list,
  routes: withOne(draft),
  open: async (user) => {
    const dialog = await openWindow(user, 0);
    await user.clear(document.querySelector('input[type="month"]') as HTMLElement);
    await sendAsItIs(user, dialog);
  },
});

readsInArabic('A draft payslip, and a line that it has already', {
  ...list,
  routes: withOne(draft),
  open: async (user) => {
    const dialog = await openOne(user);
    await user.type(dialog.getAllByRole('textbox')[0] as HTMLElement, BONUS.label);
    // The warning that quotes it, in Arabic then in French.
    await dialog.findByText(new RegExp(`.${BONUS.label}.`));
    // Without its amount.
    await user.click(dialog.getAllByRole('button').at(-3) as HTMLElement);
    await dialog.findByRole('alert');
  },
});

readsInArabic('A draft payslip that takes more than it gives, and a line that stays', {
  ...list,
  routes: {
    ...withOne({ ...draft, netSalary: '-100' }),
    [`${PATH}/payslip-1/components/line-1`]: () => refuse(503),
  },
  open: async (user) => {
    const dialog = await openOne(user);
    await user.click(within(dialog.getByRole('table')).getAllByRole('button')[0] as HTMLElement);
    await vi.waitFor(() => expect(dialog.getAllByRole('alert')).toHaveLength(2));
  },
});

readsInArabic('A draft payslip about to be issued', {
  ...list,
  routes: withOne(draft),
  open: ask(-1),
});

readsInArabic('A draft payslip about to be deleted', {
  ...list,
  routes: withOne(draft),
  open: ask(-2),
});

readsInArabic('An issued payslip whose PDF does not come', {
  ...list,
  routes: { ...withOne(issued), [`${PATH}/payslip-1/pdf`]: () => refuse(503) },
  open: async (user) => {
    const dialog = await openOne(user);
    await user.click(dialog.getAllByRole('button').at(-2) as HTMLElement);
    await dialog.findByRole('alert');
  },
});

readsInArabic('An issued payslip cancelled without a reason', {
  ...list,
  routes: withOne(issued),
  open: async (user) => sendAsItIs(user, await ask(-1)(user)),
});

readsInArabic('A cancelled payslip', { ...list, routes: withOne(cancelled), open: openOne });

readsInArabic('A payslip that cannot be read', {
  ...list,
  routes: { ...withOne(draft), [`${PATH}/payslip-1`]: () => refuse(503) },
  open: async (user) => {
    await user.click(await onlyRow());
    await within(await screen.findByRole('dialog')).findByRole('alert');
  },
});

const mine = { role: 'TEACHER', page: () => <MyPayslips /> } as const;

readsInArabic('The payslips of an employee', { ...mine, routes: withOne(cancelled) });

readsInArabic('A payslip that its employee reads', {
  ...mine,
  routes: withOne(issued),
  open: openOne,
});

afterEach(closeSchool);

/** Opens it as its employee, in another language. */
async function readBy(locale: 'fr' | 'en' | 'ar', payslip: Payslip) {
  signIn('TEACHER');
  fakeSchoolApi(withOne(payslip));
  renderScreen(<MyPayslips />, locale);
  return openOne(userEvent.setup());
}

it('says that the PDF is in French to those who read another language', async () => {
  const dialog = await readBy('en', issued);

  expect(dialog.getByRole('button', { name: 'Download the PDF' })).toHaveAccessibleDescription(
    'The PDF is in French.',
  );
});

it('says nothing of it to those who read French', async () => {
  const dialog = await readBy('fr', issued);

  expect(dialog.getByRole('button', { name: 'Télécharger le PDF' })).not.toHaveAttribute(
    'aria-describedby',
  );
  expect(dialog.queryByText(/en français/)).toBeNull();
});

it('keeps the sign of an amount on the left of its digits in Arabic', async () => {
  const dialog = await readBy('ar', { ...issued, components: [BONUS, ADVANCE] });

  const [bonus, advance] = [BONUS, ADVANCE].map(({ label }) =>
    dialog.getByRole('row', { name: new RegExp(label) }),
  );
  // Behind this mark, what follows is read from left to right.
  const MARK = '\u200e';
  expect(bonus?.textContent).toContain(`${MARK}+50,500`);
  expect(advance?.textContent).toContain(`${MARK}-90,000`);
});

it('lets each line of the reason of a cancellation run its own way', async () => {
  const reason = 'Prime oubliée\nنسيان المنحة';
  const dialog = await readBy('fr', { ...cancelled, cancelledVersions: [{ ...replaced, reason }] });

  const written = dialog.getByText(/Prime oubliée/);
  expect(written).toHaveAttribute('dir', 'auto');
  expect(written).toHaveClass('whitespace-pre-line');
});
