import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { FeeAssignment, FeeInstalment } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';

import FeeAssignmentsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const instalment = (id: string, changes: Partial<FeeInstalment> = {}): FeeInstalment => ({
  id,
  label: `Échéance ${id}`,
  dueDate: `2026-0${id}-05`,
  amount: 100,
  left: 100,
  invoiceId: null,
  ...changes,
});

const OWED: FeeAssignment = {
  id: 'a1',
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  studentLeft: false,
  classId: 'c1',
  className: 'CP A',
  feeTypeId: 'f1',
  feeName: 'Scolarité',
  schoolYear: '2026-2027',
  status: 'DUE',
  totalAmount: 300,
  paidAmount: 0,
  balance: 300,
  untrackedAdvance: 0,
  installments: [instalment('1'), instalment('2'), instalment('3')],
};
/** The first instalment is invoiced, and nothing is paid. */
const INVOICED: FeeAssignment = {
  ...OWED,
  installments: [instalment('1', { invoiceId: 'i1' }), instalment('2'), instalment('3')],
};
const PAID_IN_PART: FeeAssignment = {
  ...INVOICED,
  status: 'PARTIAL',
  paidAmount: 40,
  balance: 260,
  installments: [instalment('1', { invoiceId: 'i1', left: 60 }), instalment('2'), instalment('3')],
};

type Routes = Parameters<typeof fakeSchoolRoutes>[0];
const LIST = 'GET /api/billing/fee-assignments';

function open(owed: () => FeeAssignment[], routes: Routes = {}) {
  signIn('SCHOOL_ADMIN');
  const sent = fakeSchoolRoutes({
    [LIST]: () => ({ items: owed(), total: owed().length }),
    'GET /api/billing/fee-types': () => [
      { id: 'f1', name: 'Scolarité', schoolYear: '2026-2027', active: true },
      { id: 'f0', name: 'Scolarité', schoolYear: '2025-2026', active: false },
    ],
    'GET /api/classes': () => ({
      items: [{ id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' }],
      total: 1,
    }),
    ...routes,
  });
  renderScreen(<FeeAssignmentsPage />);
  return { sent, user: userEvent.setup() };
}

type Sent = ReturnType<typeof fakeSchoolRoutes>;
const said = () => useToastStore.getState().toasts.map(({ message }) => message);
const writes = (sent: Sent) =>
  sent.filter(({ method }) => method !== 'GET').map(({ method, path }) => `${method} ${path}`);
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

    for (const text of ['Ancien élève', 'CP A', 'Scolarité', '2026-2027', 'Payé en partie']) {
      expect(row.getByText(text)).toBeInTheDocument();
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

  it('tells a scholarship from a fee that is paid', async () => {
    open(() => [{ ...OWED, status: 'PAID', totalAmount: 0, balance: 0, installments: [] }]);

    expect((await rowOf(/Lina/)).getByText('Bourse : rien à payer')).toBeInTheDocument();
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
    expect(row.getByText('Retiré')).toBeInTheDocument();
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
    const name = 'Modifier le montant : Lina Ben Ali, Scolarité';
    await school.user.click(await screen.findByRole('button', { name }));
    const dialog = within(await screen.findByRole('dialog'));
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

  it('is never less than what is invoiced: the field says so', async () => {
    const refusal = refuseWith(409, 'FEE_AMOUNT_BELOW_INVOICED');
    Object.assign(refusal.body, { invoicedAmount: 100 });
    const { user, dialog, total } = await change(INVOICED, () => refusal);

    await user.clear(total);
    await user.type(total, '50');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(total).toHaveAccessibleDescription(/100,000.TND sont déjà facturés/),
    );
    expect(total).toBeInvalid();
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

describe('A fee taken back', () => {
  const CANCEL = 'POST /api/billing/fee-assignments/a1/cancel';
  const asked = (sent: ReturnType<typeof open>['sent']) =>
    sent.filter(({ path }) => path.endsWith('/a1/cancel')).map(({ body }) => body);
  const askToTakeBack = async (user: ReturnType<typeof userEvent.setup>) => {
    const name = 'Retirer le frais : Lina Ben Ali, Scolarité';
    await user.click(await screen.findByRole('button', { name }));
    return within(await screen.findByRole('dialog'));
  };

  it('leaves the pupil, once the question is answered', async () => {
    let owed = [OWED];
    const { user, sent } = open(() => owed, {
      [CANCEL]: () => {
        owed = [];
        return null;
      },
    });
    const dialog = await askToTakeBack(user);
    expect(dialog.getByText('Retirer « Scolarité » à Lina Ben Ali ?')).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Retirer le frais' }));

    await waitFor(() => expect(said()).toEqual(['Frais retiré.']));
    expect(writes(sent)).toEqual([CANCEL]);
    expect(asked(sent)).toEqual([{ withInvoices: false }]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('row', { name: /Lina/ })).toBeNull();
  });

  it('takes its invoice with it, and says so before', async () => {
    const { user, sent } = open(() => [INVOICED], { [CANCEL]: () => null });
    const dialog = await askToTakeBack(user);
    expect(dialog.getByText(/^La famille a une facture pour ce frais/)).toBeInTheDocument();

    await user.click(
      dialog.getByRole('button', { name: 'Annuler la facture et retirer le frais' }),
    );

    await waitFor(() => expect(said()).toEqual(['Frais retiré.']));
    // In one request: the invoice never goes without the fee.
    expect(writes(sent)).toEqual([CANCEL]);
    expect(asked(sent)).toEqual([{ withInvoices: true }]);
  });

  // « Annuler » beside « Annuler la facture » : which of the two takes nothing back?
  it('is given up with « Retour », and nothing is sent', async () => {
    const { user, sent } = open(() => [INVOICED]);
    const dialog = await askToTakeBack(user);
    expect(dialog.queryByRole('button', { name: 'Annuler' })).toBeNull();

    await user.click(dialog.getByRole('button', { name: 'Retour' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(writes(sent)).toEqual([]);
  });

  it('is asked again as a whole after a failure', async () => {
    let isDown = true;
    const { user, sent } = open(() => [INVOICED], {
      [CANCEL]: () => (isDown ? refuseWith(503, 'UNAVAILABLE') : null),
    });
    const dialog = await askToTakeBack(user);
    await user.click(dialog.getByRole('button', { name: /^Annuler la facture/ }));
    await waitFor(() => expect(said()).toHaveLength(1));
    expect(said()[0]).toMatch(/^Le frais n'est pas retiré\. /);

    isDown = false;
    await user.click(await dialog.findByRole('button', { name: /^Annuler la facture/ }));

    await waitFor(() => expect(said().at(-1)).toBe('Frais retiré.'));
    expect(asked(sent)).toEqual([{ withInvoices: true }, { withInvoices: true }]);
  });

  it('is refused once something is paid: its amount may be changed instead', async () => {
    const { user, sent } = open(() => [PAID_IN_PART]);
    const dialog = await askToTakeBack(user);
    expect(dialog.getByText(/^La famille a déjà payé 40,000.TND/)).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: /retirer/i })).toBeNull();

    await user.click(dialog.getByRole('button', { name: 'Modifier le montant' }));

    expect(await screen.findByLabelText(/^Montant total/)).toBeInTheDocument();
    expect(writes(sent)).toEqual([]);
  });
});
