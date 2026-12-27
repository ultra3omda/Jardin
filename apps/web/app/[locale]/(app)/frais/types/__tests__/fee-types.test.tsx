import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { FeeType } from '@/lib/api/fees';
import { choicesOf, inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';

import FeeTypesPage from '../page';

const TUITION: FeeType = {
  id: 'f1',
  name: 'Scolarité',
  category: 'STANDARD',
  defaultAmount: 80,
  recurrence: 'MONTHLY',
  level: 'CP',
  schoolYear: '2026-2027',
  active: true,
  assignedCount: 0,
};
const LAST_YEAR: FeeType = { ...TUITION, id: 'f0', name: 'Inscription', schoolYear: '2025-2026' };

const classes = [
  { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CP B', level: 'cp ', schoolYear: '2026-2027' },
  { id: 'c3', name: 'CE1', level: 'CE1', schoolYear: '2027-2028' },
];

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

function open(fees: FeeType[], routes: Routes = {}) {
  signIn('SCHOOL_ADMIN');
  const sent = fakeSchoolRoutes({
    'GET /api/billing/fee-types': () => fees,
    'GET /api/classes': () => ({ items: classes, total: classes.length }),
    ...routes,
  });
  renderScreen(<FeeTypesPage />);
  return { sent, user: userEvent.setup() };
}

const said = () => useToastStore.getState().toasts.map(({ message }) => message);
const writes = (sent: ReturnType<typeof fakeSchoolRoutes>) =>
  sent.filter(({ method }) => method !== 'GET');

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-15T10:00:00Z'), toFake: ['Date'] });
});
afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
  vi.useRealTimers();
});

describe('The catalogue of fees', () => {
  it('says what a fee costs and how often, its year, and who has it', async () => {
    open([{ ...TUITION, assignedCount: 25 }]);

    const row = within(await screen.findByRole('row', { name: /Scolarité/ }));

    expect(row.getByText(/^80,000.TND par mois$/)).toBeInTheDocument();
    for (const text of ['Standard', 'CP', '25']) {
      expect(row.getByText(text)).toBeInTheDocument();
    }
    expect(row.getAllByRole('cell')[0]).toHaveTextContent(
      // The end is for a phone, which has neither the category, nor the level, nor the count.
      /^Scolarité ?2026-2027 ?Standard, CP, 25 élèves$/,
    );
  });

  it('says which fees are no longer offered, and nothing of the others', async () => {
    open([TUITION, { ...LAST_YEAR, active: false }]);

    const row = within(await screen.findByRole('row', { name: /Inscription/ }));

    expect(row.getByText('Désactivé')).toBeInTheDocument();
    expect(screen.getAllByText(/^(Actif|Désactivé)$/)).toHaveLength(1);
  });

  it('leaves room for its buttons on the screen of a laptop', async () => {
    open([TUITION]);
    await screen.findByRole('row', { name: /Scolarité/ });

    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      'Nom',
      'Catégorie',
      'Montant',
      'Niveau',
      'Élèves',
      'Actions',
    ]);
  });

  it('keeps the fees of one year', async () => {
    const { user } = open([TUITION, LAST_YEAR]);
    await screen.findByRole('row', { name: /Inscription/ });

    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2026-2027');

    expect(screen.queryByRole('row', { name: /Inscription/ })).toBeNull();
    expect(screen.getByRole('row', { name: /Scolarité/ })).toBeInTheDocument();
  });

  it('is for the direction only', () => {
    signIn('TEACHER');
    const sent = fakeSchoolRoutes({});
    renderScreen(<FeeTypesPage />);

    expect(screen.getByText('Seule la direction peut gérer les frais.')).toBeInTheDocument();
    expect(sent).toEqual([]);
  });
});

describe('A new fee', () => {
  async function newFee(routes: Routes = {}) {
    const school = open([TUITION], routes);
    await school.user.click(await screen.findByRole('button', { name: 'Nouveau frais' }));
    return { ...school, dialog: within(await screen.findByRole('dialog')) };
  }

  it('is of the school year in progress, in January too', async () => {
    const { user, dialog, sent } = await newFee({ 'POST /api/billing/fee-types': () => TUITION });

    await user.type(dialog.getByLabelText(/^Nom/), 'Cantine');
    await user.type(dialog.getByLabelText(/^Montant par mois/), '45,5');
    await user.click(dialog.getByRole('button', { name: 'Créer le frais' }));

    await waitFor(() => expect(said()).toEqual(['Frais créé.']));
    expect(writes(sent)).toMatchObject([
      {
        path: '/api/billing/fee-types',
        body: {
          name: 'Cantine',
          recurrence: 'MONTHLY',
          defaultAmount: 45.5,
          schoolYear: '2026-2027',
          category: 'STANDARD',
        },
      },
    ]);
    expect(writes(sent)[0]?.body).not.toHaveProperty('level');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is never of zero because its amount was left empty', async () => {
    const { user, dialog, sent } = await newFee();

    await user.type(dialog.getByLabelText(/^Nom/), 'Cantine');
    await user.click(dialog.getByRole('button', { name: 'Créer le frais' }));

    expect(await dialog.findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(writes(sent)).toEqual([]);
  });

  it('asks for the amount of a period, or for the whole of it', async () => {
    const { user, dialog } = await newFee();

    await user.selectOptions(dialog.getByLabelText('Fréquence'), 'TERM');
    expect(dialog.getByLabelText(/^Montant par trimestre/)).toBeInTheDocument();
    await user.selectOptions(dialog.getByLabelText('Fréquence'), 'YEARLY');
    expect(dialog.getByLabelText(/^Montant pour l'année/)).toBeInTheDocument();
  });

  it('is meant for a level that classes of its year have', async () => {
    const { user, dialog, sent } = await newFee({ 'POST /api/billing/fee-types': () => TUITION });
    const levels = () =>
      within(dialog.getByLabelText('Niveau'))
        .getAllByRole('option')
        .map(({ textContent }) => textContent);
    await waitFor(() => expect(levels()).toEqual(['Tous les niveaux', 'CP']));
    await user.selectOptions(dialog.getByLabelText('Niveau'), 'CP');

    await user.selectOptions(dialog.getByLabelText('Année scolaire'), '2027-2028');

    expect(levels()).toEqual(['Tous les niveaux', 'CE1']);
    expect(dialog.getByLabelText('Niveau')).toHaveValue('');
    await user.selectOptions(dialog.getByLabelText('Niveau'), 'CE1');
    await user.type(dialog.getByLabelText(/^Nom/), 'Cantine');
    await user.type(dialog.getByLabelText(/^Montant/), '0');
    await user.click(dialog.getByRole('button', { name: 'Créer le frais' }));
    await waitFor(() => expect(writes(sent)).toHaveLength(1));
    expect(writes(sent)[0]?.body).toMatchObject({
      schoolYear: '2027-2028',
      level: 'CE1',
      defaultAmount: 0,
    });
  });

  it('says in the window why it was refused, and keeps what was typed', async () => {
    const { user, dialog } = await newFee({
      'POST /api/billing/fee-types': () => refuseWith(503, 'UNAVAILABLE'),
    });

    await user.type(dialog.getByLabelText(/^Nom/), 'Cantine');
    await user.type(dialog.getByLabelText(/^Montant/), '45');
    await user.click(dialog.getByRole('button', { name: 'Créer le frais' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(/indisponible/);
    expect(dialog.getByLabelText(/^Nom/)).toHaveValue('Cantine');
    expect(said()).toEqual([]);
  });
});

describe('A fee being changed', () => {
  async function edit(routes: Routes = {}) {
    const school = open([{ ...TUITION, assignedCount: 3 }], routes);
    await school.user.click(await inMenu(school.user, 'Modifier', 'Scolarité'));
    return { ...school, dialog: within(await screen.findByRole('dialog')) };
  }

  it('gets another amount, for the next assignments', async () => {
    const { user, dialog, sent } = await edit({ 'PATCH /api/billing/fee-types/f1': () => TUITION });
    const amount = dialog.getByLabelText(/^Montant par mois/);
    expect(amount).toHaveValue('80,000');
    expect(amount).toHaveAccessibleDescription(/Ce que les élèves doivent déjà ne change pas/);

    await user.clear(amount);
    await user.type(amount, '90');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(said()).toEqual(['Frais enregistré.']));
    expect(writes(sent).map(({ body }) => body)).toEqual([{ defaultAmount: 90 }]);
  });

  it('gets another name, and never the price it had when the window was opened', async () => {
    const { user, dialog, sent } = await edit({ 'PATCH /api/billing/fee-types/f1': () => TUITION });

    await user.type(dialog.getByLabelText(/^Nom/), ' du CP');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(said()).toEqual(['Frais enregistré.']));
    expect(writes(sent).map(({ body }) => body)).toEqual([{ name: 'Scolarité du CP' }]);
  });

  it('is left as it is when nothing was changed', async () => {
    const { user, dialog, sent } = await edit();

    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(writes(sent)).toEqual([]);
  });

  it('does not become free because its amount was erased', async () => {
    const { user, dialog, sent } = await edit();

    await user.clear(dialog.getByLabelText(/^Montant par mois/));
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await dialog.findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(writes(sent)).toEqual([]);
  });

  it('is no longer offered, then is again', async () => {
    let fee: FeeType = TUITION;
    signIn('SCHOOL_ADMIN');
    fakeSchoolRoutes({
      'GET /api/billing/fee-types': () => [fee],
      'PATCH /api/billing/fee-types/f1': ({ body }) => {
        fee = { ...fee, ...(body as Partial<FeeType>) };
        return fee;
      },
    });
    renderScreen(<FeeTypesPage />);
    const user = userEvent.setup();

    await user.click(await inMenu(user, 'Désactiver', 'Scolarité'));
    await user.click(await inMenu(user, 'Activer', 'Scolarité'));

    expect(await choicesOf(user, 'Scolarité')).toContain('Désactiver');
    expect(said()).toEqual(["Frais désactivé : il n'est plus proposé.", 'Frais activé.']);
  });
});

describe('A fee being deleted', () => {
  async function remove(fee: FeeType, routes: Routes = {}) {
    const school = open([fee], routes);
    await school.user.click(await inMenu(school.user, 'Supprimer', 'Scolarité'));
    return { ...school, dialog: within(await screen.findByRole('dialog')) };
  }
  const asked = (sent: ReturnType<typeof fakeSchoolRoutes>) =>
    writes(sent).map(({ method, path, query, body }) => ({
      request: `${method} ${path}${query.size ? `?${query}` : ''}`,
      body,
    }));

  it('leaves the catalogue when nobody has it', async () => {
    const { user, dialog, sent } = await remove(TUITION, {
      'DELETE /api/billing/fee-types/f1': () => null,
    });
    expect(dialog.getByText("Aucun élève n'a ce frais.")).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => expect(said()).toEqual(['Frais supprimé.']));
    expect(asked(sent)).toEqual([{ request: 'DELETE /api/billing/fee-types/f1', body: undefined }]);
  });

  it('is taken back from the pupils who have it, when this is what was chosen', async () => {
    const { user, dialog, sent } = await remove(
      { ...TUITION, assignedCount: 12 },
      { 'DELETE /api/billing/fee-types/f1': () => null },
    );
    expect(dialog.getByText('12 élèves ont ce frais.')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Supprimer' })).toBeDisabled();

    await user.click(dialog.getByRole('radio', { name: 'Le retirer à tous et le supprimer' }));
    await user.click(dialog.getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => expect(said()).toEqual(['Frais supprimé.']));
    expect(asked(sent)).toMatchObject([
      { request: 'DELETE /api/billing/fee-types/f1?assignments=cancel' },
    ]);
  });

  it('may only be deactivated instead, and the families go on paying it', async () => {
    const { user, dialog, sent } = await remove(
      { ...TUITION, assignedCount: 12 },
      { 'PATCH /api/billing/fee-types/f1': () => TUITION },
    );

    await user.click(dialog.getByRole('radio', { name: 'Le désactiver seulement' }));
    await user.click(dialog.getByRole('button', { name: 'Désactiver' }));

    await waitFor(() => expect(said()).toEqual(["Frais désactivé : il n'est plus proposé."]));
    expect(asked(sent)).toEqual([
      { request: 'PATCH /api/billing/fee-types/f1', body: { active: false } },
    ]);
  });

  it('stays when it is invoiced: the window says for how many, and offers to deactivate it', async () => {
    const refusal = refuseWith(409, 'FEE_TYPE_INVOICED');
    Object.assign(refusal.body, { assignedCount: 12, invoicedCount: 3 });
    const { user, dialog, sent } = await remove(
      { ...TUITION, assignedCount: 12 },
      {
        'DELETE /api/billing/fee-types/f1': () => refusal,
        'PATCH /api/billing/fee-types/f1': () => TUITION,
      },
    );
    await user.click(dialog.getByRole('radio', { name: 'Le retirer à tous et le supprimer' }));
    await user.click(dialog.getByRole('button', { name: 'Supprimer' }));

    expect(await dialog.findByText(/^3 élèves sur 12 ont déjà une facture/)).toBeInTheDocument();
    expect(dialog.queryByRole('radio')).toBeNull();
    await user.click(dialog.getByRole('button', { name: 'Désactiver' }));

    await waitFor(() => expect(said()).toEqual(["Frais désactivé : il n'est plus proposé."]));
    expect(asked(sent).at(-1)).toMatchObject({ request: 'PATCH /api/billing/fee-types/f1' });
  });

  it('has nothing to choose from when it is no longer offered already', async () => {
    const refusal = refuseWith(409, 'FEE_TYPE_INVOICED');
    Object.assign(refusal.body, { assignedCount: 12, invoicedCount: 1 });
    const { user, dialog } = await remove(
      { ...TUITION, assignedCount: 12, active: false },
      { 'DELETE /api/billing/fee-types/f1': () => refusal },
    );
    expect(dialog.queryByRole('radio')).toBeNull();
    expect(dialog.getByText(/^12 élèves ont ce frais\. .*ne doivent plus rien/)).toBeVisible();

    await user.click(dialog.getByRole('button', { name: 'Supprimer' }));

    expect(
      await dialog.findByText(/^1 élève sur 12 .* ne peut plus être supprimé\.$/),
    ).toBeVisible();
    expect(dialog.queryByRole('button', { name: 'Désactiver' })).toBeNull();
    await user.click(dialog.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks what to do when a colleague has just assigned it', async () => {
    const refusal = refuseWith(409, 'FEE_TYPE_ASSIGNED');
    Object.assign(refusal.body, { assignedCount: 1 });
    const { user, dialog } = await remove(TUITION, {
      'DELETE /api/billing/fee-types/f1': () => refusal,
    });

    await user.click(dialog.getByRole('button', { name: 'Supprimer' }));

    expect(await dialog.findByText('1 élève a ce frais.')).toBeInTheDocument();
    expect(dialog.getAllByRole('radio')).toHaveLength(2);
  });

  it('is still there after a failure, which the window tells', async () => {
    const { user, dialog } = await remove(TUITION, {
      'DELETE /api/billing/fee-types/f1': () => refuseWith(503, 'UNAVAILABLE'),
    });

    await user.click(dialog.getByRole('button', { name: 'Supprimer' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(/^Le frais n'est pas supprimé\./);
    expect(said()).toEqual([]);
  });
});
