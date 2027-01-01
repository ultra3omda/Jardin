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
import type { EmploymentContract } from '@/lib/api/hr';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';

import HrPage from '../page';
import { aContract, allOf, peopleRoutes } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

/** What the law asks of a contract: why it has a term, its trial period, its last day. */

const CONTRACT = '/api/hr/contracts/contract-1';
const FIXED_TERM = { type: 'CDD', endDate: '2027-06-30T00:00:00.000Z' } as const;

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

async function openContracts(
  contracts: EmploymentContract[],
  routes: Routes = {},
  due: EmploymentContract[] = [],
) {
  const sent = fakeSchoolRoutes({
    ...peopleRoutes(),
    'GET /api/hr/contracts': ({ query }) =>
      allOf(...(query.get('dueSoon') === 'true' ? due : contracts)),
    [`PATCH ${CONTRACT}`]: () => aContract(),
    [`POST ${CONTRACT}/end`]: () => aContract(),
    ...routes,
  });
  goTo('/fr/hr?tab=contracts');
  render(<HrPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return sent;
}

async function openWindow(action: string) {
  const user = userEvent.setup();
  await user.click(await inMenu(userEvent, action, 'Salma Gharbi'));
  const dialog = within(screen.getByRole('dialog'));
  const press = (name: string) => user.click(dialog.getByRole('button', { name }));
  return { user, dialog, press };
}

const written = (sent: SentRequest[]) =>
  sent.filter(({ method }) => method !== 'GET').map(({ path, body }) => [path, body]);
const row = () => screen.getByRole('row', { name: /Salma/ });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-24T09:00:00Z'), toFake: ['Date'] });
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
  vi.useRealTimers();
});

describe('the terms of a contract', () => {
  it('ask why it has a term, and lose the trial period that this forbids', async () => {
    const sent = await openContracts([aContract({ trialEndDate: '2027-01-31' })]);
    const { user, dialog, press } = await openWindow('Modifier');

    await user.selectOptions(dialog.getByLabelText('Type de contrat'), 'CDD');
    await user.type(dialog.getByLabelText('Fin'), '2027-06-30');
    expect(dialog.queryByLabelText(/période d'essai/)).not.toBeInTheDocument();
    await press('Enregistrer');
    const reason = dialog.getByLabelText('Motif de la durée déterminée');
    await waitFor(() =>
      expect(reason).toHaveAccessibleDescription(/que dans trois cas. Indiquez lequel/),
    );
    await user.selectOptions(reason, "Remplacement d'un employé absent");
    await press('Enregistrer');

    await waitFor(() =>
      expect(written(sent)).toEqual([
        [
          CONTRACT,
          {
            type: 'CDD',
            endDate: '2027-06-30',
            fixedTermReason: 'REPLACEMENT',
            trialEndDate: null,
          },
        ],
      ]),
    );
  });

  it('refuse a trial period that is too long, then offer to renew it', async () => {
    const sent = await openContracts([aContract()]);
    const { user, dialog, press } = await openWindow('Modifier');
    const trial = dialog.getByLabelText("Fin de la période d'essai (facultatif)");
    const renewal = "Essai renouvelé jusqu'au (facultatif)";
    expect(dialog.queryByLabelText(renewal)).not.toBeInTheDocument();

    await user.type(trial, '2027-03-01');
    await press('Enregistrer');
    await waitFor(() => expect(trial).toHaveAccessibleDescription(/dure six mois au plus/));
    await user.clear(trial);
    await user.type(trial, '2026-11-30');
    await user.type(dialog.getByLabelText(renewal), '2027-02-28');
    await press('Enregistrer');

    await waitFor(() =>
      expect(written(sent)).toEqual([
        [CONTRACT, { trialEndDate: '2026-11-30', trialRenewedUntil: '2027-02-28' }],
      ]),
    );
  });

  it('ask for the hours of a contract paid by the hour', async () => {
    const sent = await openContracts([aContract({ weeklyHours: null })]);
    const { user, dialog, press } = await openWindow('Modifier');

    await user.selectOptions(dialog.getByLabelText('Paie'), "À l'heure");
    const rate = dialog.getByLabelText('Taux horaire au début du contrat (TND)');
    await user.clear(rate);
    await user.type(rate, '12,5');
    await press('Enregistrer');
    const hours = dialog.getByLabelText('Heures par semaine');
    await waitFor(() => expect(hours).toHaveAccessibleDescription(/Indiquez les heures/));
    await user.type(hours, '20');
    await press('Enregistrer');

    await waitFor(() =>
      expect(written(sent)).toEqual([
        [CONTRACT, { payBasis: 'HOURLY', baseSalary: 12.5, weeklyHours: 20 }],
      ]),
    );
  });

  it('let what was written before these rules be corrected, and say what is missing', async () => {
    const old = aContract({ type: 'CDD', weeklyHours: null });
    const sent = await openContracts([old]);
    expect(row()).toHaveTextContent('À compléter : motif de la durée déterminée, date de fin');

    const { user, dialog, press } = await openWindow('Modifier');
    await user.type(dialog.getByLabelText('Notes de la direction (facultatif)'), 'À revoir');
    await press('Enregistrer');

    await waitFor(() => expect(written(sent)).toEqual([[CONTRACT, { notes: 'À revoir' }]]));
  });

  it('are read under the name, a rate as a rate', async () => {
    await openContracts([
      aContract({
        ...FIXED_TERM,
        fixedTermReason: 'SEASONAL',
        payBasis: 'HOURLY',
        baseSalary: '12.5',
      }),
    ]);

    expect(row()).toHaveTextContent('Travail saisonnier');
    expect(row()).toHaveTextContent(/12,500 TND par heure/);
    expect(row()).not.toHaveTextContent('À compléter');
  });
});

describe('ending a contract', () => {
  it('asks for the last day, today unless told otherwise, and for the reason', async () => {
    const sent = await openContracts([aContract()]);
    const { user, dialog, press } = await openWindow('Clôturer');

    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/^Salma Gharbi/);
    expect(dialog.getByLabelText('Dernier jour travaillé')).toHaveValue('2026-12-24');
    await press('Clôturer');
    const reason = dialog.getByLabelText('Motif de la fin');
    await waitFor(() =>
      expect(reason).toHaveAccessibleDescription('Choisissez le motif de la fin.'),
    );
    expect(written(sent)).toEqual([]);
    await user.selectOptions(reason, 'Démission');
    await press('Clôturer');

    await waitFor(() =>
      expect(written(sent)).toEqual([
        [`${CONTRACT}/end`, { endedOn: '2026-12-24', endReason: 'RESIGNATION' }],
      ]),
    );
    expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual([
      'Contrat clôturé.',
    ]);
  });

  it('on a day to come is a departure that is planned, within the term', async () => {
    const sent = await openContracts([aContract({ ...FIXED_TERM, fixedTermReason: 'INCREASE' })]);
    const { user, dialog, press } = await openWindow('Clôturer');
    const day = dialog.getByLabelText('Dernier jour travaillé');

    await user.clear(day);
    await user.type(day, '2027-07-01');
    await user.selectOptions(dialog.getByLabelText('Motif de la fin'), 'Démission');
    await press('Clôturer');
    await waitFor(() => expect(day).toHaveAccessibleDescription(/et sa fin prévue/));
    await user.clear(day);
    await user.type(day, '2027-01-31');
    await press('Clôturer');

    await waitFor(() => expect(written(sent)).toHaveLength(1));
    await waitFor(() =>
      expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual([
        'Départ enregistré.',
      ]),
    );
  });

  it('keeps the window open when it is refused', async () => {
    await openContracts([aContract()], {
      [`POST ${CONTRACT}/end`]: () => refuseWith(400, 'CONTRACT_ENDS_AFTER_TERM'),
    });
    const { user, dialog, press } = await openWindow('Clôturer');

    await user.selectOptions(dialog.getByLabelText('Motif de la fin'), 'Autre');
    await press('Clôturer');

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      /Le contrat n'est pas clôturé.*après la fin prévue/,
    );
  });

  it('shows the day it stops, before it comes and after', async () => {
    const leaving = { endedOn: '2027-01-15', endReason: 'RESIGNATION' } as const;
    await openContracts([aContract(leaving)]);

    expect(row()).toHaveTextContent('du 01/09/2026 au 15/01/2027');
    expect(row()).toHaveTextContent('Départ prévu le 15/01/2027 : Démission');
    expect(row()).toHaveTextContent('En cours');
  });

  it('is taken back by clearing the last day', async () => {
    const over = aContract({
      ...FIXED_TERM,
      fixedTermReason: 'INCREASE',
      status: 'ENDED',
      endedOn: '2026-12-10',
      endReason: 'DISMISSAL',
    });
    const sent = await openContracts([over]);
    expect(row()).toHaveTextContent('du 01/09/2026 au 10/12/2026');
    expect(row()).toHaveTextContent('Motif de la fin : Licenciement');

    const { user, dialog, press } = await openWindow('Modifier');
    await user.clear(dialog.getByLabelText('Dernier jour travaillé'));
    await press('Enregistrer');

    await waitFor(() =>
      expect(written(sent)).toEqual([[CONTRACT, { endedOn: null, endReason: null }]]),
    );
  });
});

describe('what ends within thirty days', () => {
  const named = (id: string, terms: Partial<EmploymentContract>) =>
    aContract({ id, employeeName: id, ...terms });

  it('comes first, the soonest at the top, and no more than five', async () => {
    const term = (id: string, day: string) =>
      named(id, { ...FIXED_TERM, endDate: `${day}T00:00:00.000Z` });
    await openContracts([aContract()], {}, [
      term('Amine', '2027-01-20'),
      named('Nour', { trialEndDate: '2026-11-30', trialRenewedUntil: '2027-01-02' }),
      ...[3, 4, 5, 6].map((day) => term(`Rim ${day}`, `2027-01-0${day}`)),
    ]);

    const panel = within(
      await screen.findByRole('region', { name: 'Échéances des 30 prochains jours' }),
    );
    const lines = panel.getAllByRole('listitem').map(({ textContent }) => textContent);
    expect(lines).toHaveLength(5);
    expect(lines[0]).toBe("NourPériode d'essai jusqu'au 02/01/2027");
    expect(lines[1]).toBe('Rim 3Arrive à son terme le 03/01/2027');
    expect(panel.getByText('et 1 autre contrat, signalé dans la liste')).toBeVisible();
  });

  it('takes no room when there is nothing', async () => {
    await openContracts([aContract()]);

    expect(screen.queryByRole('region', { name: /Échéances/ })).not.toBeInTheDocument();
  });
});
