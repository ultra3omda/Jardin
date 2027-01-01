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
import { useToastStore } from '@/lib/ui/use-toast';
import { choicesOf, inMenu } from '@/lib/test-utils/row-menu';
import HrPage from '../page';
import { aContract, allOf, ofRim, peopleRoutes } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

function school(contracts = [aContract()], routes: Routes = {}): SentRequest[] {
  return fakeSchoolRoutes({
    ...peopleRoutes(),
    'GET /api/hr/contracts': () => allOf(...contracts),
    ...routes,
  });
}

async function openContracts() {
  const user = userEvent.setup();
  goTo('/fr/hr?tab=contracts');
  render(<HrPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return user;
}

const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) });
const inRow = (name: string, button: string) => inMenu(userEvent, button, name);
const inWindow = () => within(screen.getByRole('dialog'));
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

describe('the contracts of the staff', () => {
  it('keep the name of who has left, the millimes and the days as they were written', async () => {
    school([
      aContract(),
      aContract({ id: 'c2', ...ofRim, status: 'ENDED', endDate: '2026-11-30T00:00:00.000Z' }),
    ]);
    await openContracts();

    expect(rowOf('Salma Gharbi')).toHaveTextContent(/1\s250,500 TND/);
    expect(rowOf('Salma Gharbi')).toHaveTextContent('à partir du 01/09/2026');
    expect(rowOf('Rim Gharbi')).toHaveTextContent('Rim Gharbi (compte désactivé)');
    expect(rowOf('Rim Gharbi')).toHaveTextContent('du 01/09/2026 au 30/11/2026');
    expect(rowOf('Rim Gharbi')).toHaveTextContent('Terminé');
  });

  it('say where they stand today, and only one that runs can be closed', async () => {
    school([
      // Its last day is worked.
      aContract({ endDate: '2026-12-24T00:00:00.000Z' }),
      // Nobody closed it when its term came.
      aContract({ id: 'c2', employeeName: 'Amine Gharbi', endDate: '2026-12-23T00:00:00.000Z' }),
      aContract({ id: 'c3', employeeName: 'Nour Gharbi', startDate: '2027-01-04T00:00:00.000Z' }),
    ]);
    await openContracts();

    expect(rowOf('Salma')).toHaveTextContent('En cours');
    expect(rowOf('Amine')).toHaveTextContent('Terminé');
    expect(rowOf('Nour')).toHaveTextContent('À venir');
    // Each with the shape of what it means: done, without a follow-up, planned.
    const meaningOf = (name: string, word: string) =>
      within(rowOf(name)).getByText(word).getAttribute('data-status');
    expect([
      meaningOf('Salma', 'En cours'),
      meaningOf('Amine', 'Terminé'),
      meaningOf('Nour', 'À venir'),
    ]).toEqual(['positive', 'neutral', 'info']);
    expect(await choicesOf(userEvent, 'Salma Gharbi')).toContain('Clôturer');
    expect(await choicesOf(userEvent, 'Amine Gharbi')).not.toContain('Clôturer');
  });

  it('are asked for one page at a time, and found by name', async () => {
    const sent = school();
    const user = await openContracts();

    await user.type(screen.getByLabelText('Rechercher un employé'), 'gharbi');

    await waitFor(() => {
      const last = sent.filter(({ path }) => path === '/api/hr/contracts').at(-1);
      expect([last?.query.get('search'), last?.query.get('page')]).toEqual(['gharbi', '1']);
    });
  });

  it('start with an employee, a type, a salary and a day', async () => {
    const sent = school([aContract()], { 'POST /api/hr/contracts': () => aContract() });
    const user = await openContracts();

    await user.click(screen.getByRole('button', { name: 'Nouveau contrat' }));
    await waitFor(() =>
      expect(inWindow().getByRole('option', { name: /Amine/ })).toBeInTheDocument(),
    );
    // Somebody who left cannot be hired without opening their account again.
    expect(inWindow().queryByRole('option', { name: /Rim/ })).not.toBeInTheDocument();
    await user.selectOptions(inWindow().getByLabelText('Employé'), 'amine');
    await user.type(inWindow().getByLabelText('Salaire de base (TND)'), '980,750');
    await user.type(inWindow().getByLabelText('Début'), '2027-01-04');
    await user.click(inWindow().getByRole('button', { name: 'Créer le contrat' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(written(sent)).toEqual([
      [
        'POST',
        '/api/hr/contracts',
        {
          userId: 'amine',
          type: 'CDI',
          payBasis: 'MONTHLY',
          baseSalary: 980.75,
          startDate: '2027-01-04',
          endDate: null,
          fixedTermReason: null,
          trialEndDate: null,
          trialRenewedUntil: null,
          weeklyHours: null,
          notes: null,
        },
      ],
    ]);
    expect(toasts()).toEqual(['Contrat créé.']);
  });

  it('are not written without a salary', async () => {
    const sent = school();
    const user = await openContracts();

    await user.click(screen.getByRole('button', { name: 'Nouveau contrat' }));
    await user.click(inWindow().getByRole('button', { name: 'Créer le contrat' }));

    expect(await inWindow().findAllByText('Ce champ est obligatoire.')).toHaveLength(3);
    expect(inWindow().getByLabelText('Salaire de base (TND)')).toHaveAccessibleDescription(
      'Ce champ est obligatoire.',
    );
    expect(written(sent)).toEqual([]);
  });

  it.each([
    ['Salaire au début du contrat (TND)', '1.450,750', 'Écrivez un nombre.'],
    ['Salaire au début du contrat (TND)', '1450,7505', 'Un montant a trois décimales au plus.'],
    ['Heures par semaine (facultatif)', '37,5', 'Écrivez un nombre entier.'],
    ['Heures par semaine (facultatif)', '35 h', 'Écrivez un nombre.'],
    ['Heures par semaine (facultatif)', '81', 'Écrivez 80 ou moins.'],
  ])('are not written with %s: « %s »', async (field, typed, reason) => {
    const sent = school();
    const user = await openContracts();

    await user.click(await inRow('Salma', 'Modifier'));
    await user.clear(inWindow().getByLabelText(field));
    await user.type(inWindow().getByLabelText(field), typed);
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    expect(await inWindow().findByText(reason)).toBeInTheDocument();
    expect(inWindow().getByLabelText(field)).toHaveValue(typed);
    expect(written(sent)).toEqual([]);
  });

  it('lose the end that is cleared, and nothing else is sent', async () => {
    const fixedTerm = aContract({ type: 'CDD', endDate: '2027-06-30T00:00:00.000Z' });
    const sent = school([fixedTerm], { 'PATCH /api/hr/contracts/contract-1': () => aContract() });
    const user = await openContracts();

    await user.click(await inRow('Salma', 'Modifier'));
    expect(inWindow().getByLabelText('Fin')).toHaveValue('2027-06-30');
    expect(inWindow().queryByText(/Ce contrat est terminé/)).not.toBeInTheDocument();
    await user.selectOptions(inWindow().getByLabelText('Type de contrat'), 'CDI');
    await user.clear(inWindow().getByLabelText('Fin (facultatif)'));
    await user.clear(inWindow().getByLabelText('Heures par semaine (facultatif)'));
    expect(inWindow().getByLabelText('Heures par semaine (facultatif)')).toHaveValue('');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(written(sent)).toEqual([
        [
          'PATCH',
          '/api/hr/contracts/contract-1',
          { type: 'CDI', endDate: null, weeklyHours: null },
        ],
      ]),
    );
  });

  it('are not written for a fixed term without its end', async () => {
    const sent = school();
    const user = await openContracts();

    await user.click(await inRow('Salma', 'Modifier'));
    await user.selectOptions(inWindow().getByLabelText('Type de contrat'), 'CDD');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    expect(
      await inWindow().findByText('Un contrat à durée déterminée a une date de fin.'),
    ).toBeInTheDocument();
    expect(written(sent)).toEqual([]);
  });

  it('still take the salary of a fixed term that was written without its end', async () => {
    const old = aContract({ type: 'CDD' });
    const sent = school([old], { 'PATCH /api/hr/contracts/contract-1': () => old });
    const user = await openContracts();

    await user.click(await inRow('Salma', 'Modifier'));
    await user.clear(inWindow().getByLabelText('Salaire au début du contrat (TND)'));
    await user.type(inWindow().getByLabelText('Salaire au début du contrat (TND)'), '1300');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(written(sent)).toEqual([
        ['PATCH', '/api/hr/contracts/contract-1', { baseSalary: 1300 }],
      ]),
    );
  });

  it('keep the notes of the direction, which are corrected on their own', async () => {
    const noted = aContract({ notes: "Période d'essai jusqu'au 30/11" });
    const sent = school([noted], { 'PATCH /api/hr/contracts/contract-1': () => noted });
    const user = await openContracts();

    expect(rowOf('Salma')).toHaveTextContent("Période d'essai jusqu'au 30/11");
    await user.click(await inRow('Salma', 'Modifier'));
    await user.clear(inWindow().getByLabelText('Notes de la direction (facultatif)'));
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(written(sent)).toEqual([['PATCH', '/api/hr/contracts/contract-1', { notes: null }]]),
    );
  });

  it('say, where a salary is corrected, which payslips will take it', async () => {
    school();
    const user = await openContracts();

    await user.click(await inRow('Salma', 'Modifier'));

    expect(
      inWindow().getByText(/utilisez « Changer le salaire ». Une fiche déjà préparée/),
    ).toBeVisible();
  });

  it('run again once the end of one that is over is moved, as the window says', async () => {
    const over = aContract({ ...ofRim, status: 'ENDED', endDate: '2026-11-30T00:00:00.000Z' });
    const sent = school([over], { 'PATCH /api/hr/contracts/contract-1': () => over });
    const user = await openContracts();

    await user.click(await inRow('Rim', 'Modifier'));
    const end = inWindow().getByLabelText('Fin (facultatif)');
    expect(end).toHaveAccessibleDescription(
      "Ce contrat est terminé. Il reprend si vous mettez une fin à venir, ou si vous l'effacez.",
    );
    await user.clear(end);
    await user.type(end, '2027-01-10');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(written(sent)).toEqual([
        ['PATCH', '/api/hr/contracts/contract-1', { endDate: '2027-01-10' }],
      ]),
    );
  });

  it('say in the window why a change is refused, and keep what was typed', async () => {
    school([aContract()], {
      'PATCH /api/hr/contracts/contract-1': () => refuseWith(400, 'END_BEFORE_START'),
    });
    const user = await openContracts();

    await user.click(await inRow('Salma', 'Modifier'));
    await user.clear(inWindow().getByLabelText('Salaire au début du contrat (TND)'));
    await user.type(inWindow().getByLabelText('Salaire au début du contrat (TND)'), '1300');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    expect(await inWindow().findByRole('alert')).toHaveTextContent(
      /Le contrat n'est pas enregistré.*date de fin/,
    );
    expect(inWindow().getByLabelText('Salaire au début du contrat (TND)')).toHaveValue('1300');
    expect(toasts()).toEqual([]);
  });

  it('are deleted once it is asked, by name', async () => {
    const path = '/api/hr/contracts/contract-1';
    const sent = school([aContract()], { [`DELETE ${path}`]: () => null });
    const user = await openContracts();

    await user.click(await inRow('Salma', 'Supprimer'));
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/^Salma Gharbi/);
    expect(written(sent)).toEqual([]);
    await user.click(inWindow().getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => expect(toasts()).toEqual(['Contrat supprimé.']));
    expect(written(sent).map(([m, p]) => [m, p])).toEqual([['DELETE', path]]);
  });
});

describe('the staff file', () => {
  it('sends an employee to their own', async () => {
    signIn('TEACHER');
    school();
    render(<HrPage />, { wrapper: frenchTab() });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Contrats, congés et paie');
    expect(screen.getByRole('link', { name: 'Mon dossier' })).toHaveAttribute(
      'href',
      '/mon-dossier',
    );
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('has one place for each thing, reached with the arrows', async () => {
    school();
    const user = await openContracts();

    screen.getByRole('tab', { name: 'Contrats' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Dossiers légaux' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{ArrowLeft}');

    expect(screen.getByRole('tab', { name: 'Personnel' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent('Personnel');
    // The title of the page itself does not move.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Contrats, congés et paie');
  });
});
