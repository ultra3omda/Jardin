import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { FeeAssignment } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';

import FeeAssignmentsPage from '../page';

import {
  ask,
  INVOICED,
  invoice,
  open,
  OWED,
  PAID_IN_PART,
  type Routes,
  said,
  type Sent,
  writes,
} from './assigned-fees';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const lastAsked = (sent: Sent) =>
  Object.fromEntries(
    sent.filter(({ path }) => path === '/api/billing/fee-assignments').at(-1)?.query ?? [],
  );
const rowOf = async (name: RegExp) => within(await screen.findByRole('row', { name }));

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
});

describe('What each pupil owes', () => {
  it('says for which fee and year, how much, and what is left', async () => {
    open(() => [{ ...PAID_IN_PART, studentLeft: true }]);

    const row = await rowOf(/Lina Ben Ali/);

    for (const text of ['Ancien élève', 'CP A']) {
      expect(row.getByText(text)).toBeInTheDocument();
    }
    // In its column on a wide screen, under the name on a phone.
    for (const text of ['Scolarité', '2026-2027', 'Payé en partie']) {
      expect(row.getAllByText(text)).toHaveLength(2);
    }
    for (const amount of [/^300,000.TND$/, /^260,000.TND$/, /^Déjà payé : 40,000.TND$/]) {
      expect(row.getByText(amount)).toBeInTheDocument();
    }
  });

  it('speaks of what is paid only when something is: the buttons keep their room', async () => {
    open(() => [OWED]);

    const row = await rowOf(/Lina/);

    expect(row.queryByText(/Déjà payé/)).toBeNull();
    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      'Élève',
      'Frais',
      'Total',
      'Reste à payer',
      'Statut',
      'Actions',
    ]);
  });

  it('explains what is left when an advance was once taken off', async () => {
    open(() => [{ ...OWED, totalAmount: 350, untrackedAdvance: 50 }]);

    const row = await rowOf(/Lina/);

    expect(row.getByText(/^300,000.TND$/)).toBeInTheDocument();
    expect(row.getByText(/^Avance déduite : 50,000.TND$/)).toBeInTheDocument();
  });

  it.each([
    ['DUE', 'À payer', 'info'],
    ['PARTIAL', 'Payé en partie', 'caution'],
    ['PAID', 'Payé', 'positive'],
    ['CANCELLED', 'Retiré', 'neutral'],
  ] as const)(
    'shows the state %s with the shape of what it means',
    async (status, word, meaning) => {
      open(() => [{ ...OWED, status, studentLeft: true }]);

      const row = await rowOf(/Lina/);

      const [state] = row.getAllByText(word) as [HTMLElement];
      expect(state).toHaveAttribute('data-status', meaning);
      expect(state.querySelector('svg')).not.toBeNull();
      // What is out of the ordinary about the pupil is said, and calls for nothing.
      expect(row.getByText('Ancien élève')).toHaveAttribute('data-status', 'neutral');
    },
  );

  it('tells a scholarship from a fee that is paid', async () => {
    open(() => [{ ...OWED, status: 'PAID', totalAmount: 0, balance: 0, installments: [] }]);

    expect((await rowOf(/Lina/)).getAllByText('Bourse : rien à payer')).toHaveLength(2);
  });

  it('is found by class, by fee, by year and by name', async () => {
    const { user, sent } = open(() => [OWED]);
    await rowOf(/Lina/);
    await screen.findByRole('option', { name: /CP A/ });

    await user.selectOptions(screen.getByLabelText('Classe'), 'c1');
    await user.selectOptions(screen.getByLabelText('Frais'), 'f0');
    await waitFor(() =>
      expect(lastAsked(sent)).toMatchObject({ page: '1', classId: 'c1', feeTypeId: 'f0' }),
    );
    expect(lastAsked(sent)).not.toHaveProperty('cancelled');
    // The fee chosen is not one of the year chosen next.
    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2026-2027');
    await waitFor(() => expect(lastAsked(sent)).toMatchObject({ schoolYear: '2026-2027' }));
    expect(lastAsked(sent)).not.toHaveProperty('feeTypeId');

    await user.type(screen.getByRole('searchbox', { name: 'Rechercher un élève' }), 'lina');
    await waitFor(() => expect(lastAsked(sent)).toMatchObject({ search: 'lina' }));
  });

  it('shows everything again when nothing matches', async () => {
    let owed = [OWED];
    const { user } = open(() => owed);
    await rowOf(/Lina/);
    owed = [];
    await user.selectOptions(screen.getByLabelText('Frais à afficher'), 'takenBack');
    expect(await screen.findByText('Rien ne correspond à ce choix.')).toBeInTheDocument();

    owed = [OWED];
    await user.click(screen.getByRole('button', { name: 'Tout afficher' }));

    await rowOf(/Lina/);
    expect(screen.getByLabelText('Frais à afficher')).toHaveValue('');
  });

  it('leaves nothing to do on a fee that was taken back', async () => {
    const { user, sent } = open(() => [{ ...OWED, status: 'CANCELLED', balance: 0 }]);
    await rowOf(/Lina/);
    await user.selectOptions(screen.getByLabelText('Frais à afficher'), 'takenBack');
    await waitFor(() => expect(lastAsked(sent)).toMatchObject({ cancelled: 'true' }));

    const row = await rowOf(/Lina/);
    expect(row.getAllByText('Retiré')).toHaveLength(2);
    expect(row.queryByRole('button')).toBeNull();
  });

  it('is for the direction only', () => {
    signIn('STAFF');
    const sent = fakeSchoolRoutes({});
    renderScreen(<FeeAssignmentsPage />);

    expect(screen.getByText('Seule la direction peut gérer les frais.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Affecter un frais' })).toBeNull();
    expect(sent).toEqual([]);
  });

  it('leads to the assignment of a fee', async () => {
    open(() => []);

    expect(await screen.findByText('Aucun frais affecté')).toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: 'Affecter un frais' })) {
      expect(link).toHaveAttribute('href', '/frais/affectation/new');
    }
  });
});

describe('Another amount', () => {
  async function change(assignment: FeeAssignment, answer?: Routes[string]) {
    const school = open(() => [assignment], {
      'PATCH /api/billing/fee-assignments/a1': answer ?? (() => assignment),
    });
    const dialog = await ask(school.user, 'Modifier le montant');
    return { ...school, dialog, total: dialog.getByLabelText(/^Montant total/) };
  }

  it('is shared between the instalments that are not invoiced, which the window lists', async () => {
    const { user, dialog, total, sent } = await change(PAID_IN_PART);
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      'Lina Ben Ali : Scolarité 2026-2027',
    );
    const [first, ...others] = dialog
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell'));
    expect(first![0]).toHaveTextContent(/1 ?05\/01\/2026$/);
    expect([first!, ...others].map((cells) => cells.at(-1)?.textContent)).toEqual([
      'Payée en partie',
      'Pas encore facturée',
      'Pas encore facturée',
    ]);
    expect(total).toHaveValue('300,000');
    expect(total).toHaveAccessibleDescription(/^Au moins 100,000.TND, déjà facturés\./);

    await user.clear(total);
    await user.type(total, '250,5');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(said()).toEqual(['Montant modifié.']));
    expect(sent.find(({ method }) => method === 'PATCH')?.body).toEqual({ totalAmount: 250.5 });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is not zero because the field was emptied, and is when it is typed', async () => {
    const { user, dialog, total, sent } = await change(OWED);
    expect(total).toHaveAccessibleDescription(/Écrivez 0 pour une bourse\.$/);
    await user.clear(total);
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));
    expect(await dialog.findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(writes(sent)).toEqual([]);

    await user.type(total, '0');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(said()).toEqual(['Montant modifié.']));
    expect(sent.find(({ method }) => method === 'PATCH')?.body).toEqual({ totalAmount: 0 });
  });

  const paid = invoice(0, { canBeCancelled: false });
  it.each([
    [
      'the field says so',
      { invoices: [paid], lowestAmount: 100 },
      /100,000.TND sont déjà facturés : écrivez ce montant ou plus\.$/,
      [],
    ],
    [
      'the field names the invoice to cancel first',
      { invoices: [paid, invoice(1)], lowestAmount: 40 },
      /100,000.TND sont déjà facturés\. Pour descendre jusqu'à 40,000.TND, annulez d'abord la facture non payée \(2026-000121 ?\(nouvel onglet\)\)\.$/,
      ['/billing/i1'],
    ],
    [
      'the field names the invoices to cancel first',
      { invoices: [paid, invoice(1), invoice(2)], lowestAmount: 0 },
      /Pour descendre jusqu'à 0,000.TND, annulez d'abord les factures non payées \(2026-000121.*, 2026-000122.*\)\.$/,
      ['/billing/i1', '/billing/i2'],
    ],
  ])('is never less than what is invoiced: %s', async (_what, allows, sentence, links) => {
    const { user, dialog, total } = await change(INVOICED, () =>
      refuseWith(409, 'FEE_AMOUNT_BELOW_INVOICED', { invoicedAmount: 100, ...allows }),
    );

    await user.clear(total);
    await user.type(total, '30');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(total).toHaveAccessibleDescription(sentence));
    expect(total).toBeInvalid();
    expect(dialog.queryAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(links);
    expect(dialog.queryByText(/n'est pas modifié/)).toBeNull();
  });

  it('puts back an advance that nobody was ever asked for', async () => {
    const { dialog } = await change({ ...OWED, totalAmount: 350, untrackedAdvance: 50 });

    const advance = dialog.getByText(/^Une avance de 50,000.TND a été déduite/);
    expect(advance).toHaveTextContent(/a été payée, écrivez .* sans elle, soit 300,000.TND\./);
    expect(advance).toHaveTextContent(/Sinon, enregistrez : elle s'ajoute aux échéances\.$/);
  });

  it('says in the window why it was refused', async () => {
    const { user, dialog, total } = await change(OWED, () => refuseWith(503, 'UNAVAILABLE'));

    await user.clear(total);
    await user.type(total, '250');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(/^Le montant n'est pas modifié\./);
    expect(said()).toEqual([]);
  });
});
