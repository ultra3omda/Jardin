import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';

import HrPage from '../page';
import { aContract, allOf, peopleRoutes } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const STEPS = '/api/hr/contracts/contract-1/salary-steps';
const AMOUNT = 'Nouveau salaire de base (TND)';
const DAY = 'À compter du';

const NOVEMBER = { id: 's1', effectiveOn: '2026-11-01', baseSalary: '1300' };
const MARCH = { id: 's2', effectiveOn: '2027-03-01', baseSalary: '1400.75' };
const raised = aContract({ salarySteps: [NOVEMBER, MARCH] });

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

async function openContracts(contract = raised, routes: Routes = {}) {
  const sent = fakeSchoolRoutes({
    ...peopleRoutes(),
    'GET /api/hr/contracts': () => allOf(contract),
    ...routes,
  });
  goTo('/fr/hr?tab=contracts');
  render(<HrPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return sent;
}

/** The window where a salary is changed, and whoever types in it. */
async function openWindow() {
  const user = userEvent.setup();
  await user.click(await inMenu(userEvent, 'Changer le salaire', 'Salma Gharbi'));
  return { user, dialog: within(screen.getByRole('dialog')) };
}

const plain = (element: HTMLElement) => element.textContent?.replace(/\s/g, ' ');
const written = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method !== 'GET')
    .map(({ method, path, body }) => [method, path, body]);
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-24T09:00:00Z'), toFake: ['Date'] });
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
  vi.useRealTimers();
});

describe('the salary of a contract', () => {
  it('is the one of today, with the next one', async () => {
    await openContracts();

    const row = plain(screen.getByRole('row', { name: /Salma/ }));
    expect(row).toContain('1 300,000 TND');
    expect(row).not.toContain('depuis le');
    expect(row).toContain('1 400,750 TND dès le 01/03/2027');
    expect(row).not.toContain('1 250,500');
  });

  it('is said with its day when nothing else is planned', async () => {
    await openContracts(aContract({ salarySteps: [NOVEMBER] }));

    expect(plain(screen.getByRole('row', { name: /Salma/ }))).toContain('depuis le 01/11/2026');
  });

  it('is listed from the start of the contract', async () => {
    await openContracts();
    const { dialog } = await openWindow();

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Salma Gharbi');
    expect(dialog.getAllByRole('listitem').map(plain)).toEqual([
      'Au début du contrat1 250,500 TND',
      'à partir du 01/11/20261 300,000 TNDRetirer',
      'à partir du 01/03/20271 400,750 TNDRetirer',
    ]);
  });

  it('changes from a day on', async () => {
    const sent = await openContracts(aContract(), { [`POST ${STEPS}`]: () => raised });
    const { user, dialog } = await openWindow();

    await user.type(dialog.getByLabelText(AMOUNT), '1 350,750');
    await user.type(dialog.getByLabelText(DAY), '2027-01-01');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(written(sent)).toEqual([
      ['POST', STEPS, { baseSalary: 1350.75, effectiveOn: '2027-01-01' }],
    ]);
    expect(toasts()).toEqual(['Salaire enregistré.']);
  });

  it.each([
    ['its first day, which its own form corrects', '2026-09-01'],
    ['a day after its end', '2027-07-01'],
  ])('does not change on %s', async (_which, day) => {
    const fixedTerm = aContract({ type: 'CDD', endDate: '2027-06-30T00:00:00.000Z' });
    const sent = await openContracts(fixedTerm);
    const { user, dialog } = await openWindow();

    await user.type(dialog.getByLabelText(AMOUNT), '1350');
    await user.type(dialog.getByLabelText(DAY), day);
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await dialog.findByText(/Choisissez un jour après le début du contrat/)).toBeVisible();
    expect(written(sent)).toEqual([]);
  });

  it('asks for the amount and the day', async () => {
    const sent = await openContracts();
    const { user, dialog } = await openWindow();

    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await dialog.findAllByText('Ce champ est obligatoire.')).toHaveLength(2);
    expect(written(sent)).toEqual([]);
  });

  it('keeps what was typed when the school refuses, with the reason', async () => {
    await openContracts(raised, { [`POST ${STEPS}`]: () => refuseWith(404, 'CONTRACT_NOT_FOUND') });
    const { user, dialog } = await openWindow();

    await user.type(dialog.getByLabelText(AMOUNT), '1350');
    await user.type(dialog.getByLabelText(DAY), '2027-01-01');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent("Le salaire n'est pas enregistré.");
    expect(dialog.getByLabelText(AMOUNT)).toHaveValue('1350');
  });

  it('goes back to the one before when a change is removed', async () => {
    const sent = await openContracts(raised, { [`DELETE ${STEPS}/s2`]: () => null });
    const { user, dialog } = await openWindow();

    await user.click(dialog.getByRole('button', { name: 'Retirer : à partir du 01/03/2027' }));

    await waitFor(() => expect(dialog.getAllByRole('listitem')).toHaveLength(2));
    expect(written(sent).map(([method, path]) => [method, path])).toEqual([
      ['DELETE', `${STEPS}/s2`],
    ]);
    expect(toasts()).toEqual(['Changement de salaire retiré.']);
  });

  it('says which change was not removed, and why', async () => {
    await openContracts(raised, {
      [`DELETE ${STEPS}/s1`]: () => refuseWith(404, 'SALARY_CHANGE_NOT_FOUND'),
    });
    const { user, dialog } = await openWindow();

    await user.click(dialog.getByRole('button', { name: 'Retirer : à partir du 01/11/2026' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      /n'est pas retiré.*n'existe pas ou a été retiré/,
    );
    expect(dialog.getAllByRole('listitem')).toHaveLength(3);
  });
});
