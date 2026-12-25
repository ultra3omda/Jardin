import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { useRouter } from '@/lib/api/__tests__/fake-navigation';
import type { FeeAssignmentPreview, FeeType } from '@/lib/api/fees';
import { useUnsavedWork } from '@/lib/ui/unsaved-work';
import { useToastStore } from '@/lib/ui/use-toast';

import AssignFeePage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const TUITION: FeeType = {
  id: 'f1',
  name: 'Scolarité',
  category: 'STANDARD',
  defaultAmount: 80,
  recurrence: 'MONTHLY',
  level: null,
  schoolYear: '2026-2027',
  active: true,
  assignedCount: 0,
};
const fees: FeeType[] = [
  TUITION,
  { ...TUITION, id: 'f2', name: 'Livres', recurrence: 'ONCE', defaultAmount: 30, level: 'cp' },
  { ...TUITION, id: 'f3', name: 'Ancienne cantine', active: false },
  { ...TUITION, id: 'f0', schoolYear: '2025-2026', recurrence: 'TERM' },
];
const classes = [
  { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CP B', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c3', name: 'CE1 A', level: 'CE1', schoolYear: '2026-2027' },
  { id: 'c0', name: 'CP A', level: 'CP', schoolYear: '2024-2025' },
];

const pupil = (id: string, name: string, className = 'CP A') => ({ id, name, className });
const PREVIEW: FeeAssignmentPreview = {
  students: Array.from({ length: 25 }, (_, i) => pupil(`s${i}`, `Élève numéro ${i + 1}`)),
  alreadyAssigned: 0,
  cancelledBefore: [],
  perStudent: {
    total: 800,
    installments: Array.from({ length: 10 }, (_, i) => ({
      label: `Tranche ${i + 1}`,
      dueDate: `2026-${String(i + 1).padStart(2, '0')}-05`,
      amount: 80,
    })),
  },
};

type Routes = Parameters<typeof fakeSchoolRoutes>[0];
type Sent = ReturnType<typeof fakeSchoolRoutes>;
const CHECK = '/api/billing/fee-assignments/preview';
const ASSIGN = '/api/billing/fee-assignments/bulk';

function open(routes: Routes = {}) {
  signIn('SCHOOL_ADMIN');
  const sent = fakeSchoolRoutes({
    'GET /api/billing/fee-types': () => fees,
    'GET /api/classes': () => ({ items: classes, total: classes.length }),
    [`POST ${CHECK}`]: () => PREVIEW,
    [`POST ${ASSIGN}`]: () => ({ created: 25, skipped: 0, cancelled: 0 }),
    ...routes,
  });
  renderScreen(<AssignFeePage />);
  return { sent, user: userEvent.setup() };
}

const bodies = (sent: Sent, path: string) =>
  sent.filter((request) => request.path === path).map(({ body }) => body);
const said = () => useToastStore.getState().toasts.map(({ message }) => message);
const optionsOf = (field: HTMLElement) =>
  within(field)
    .getAllByRole('option')
    .map(({ textContent }) => textContent);
const go = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Continuer' }));

async function choose(user: ReturnType<typeof userEvent.setup>, feeId = 'f1', classId?: string) {
  await user.selectOptions(await screen.findByLabelText(/^Frais/), feeId);
  if (classId) await user.selectOptions(screen.getByLabelText(/^Classe/), classId);
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-08-20T10:00:00Z'), toFake: ['Date'] });
});
afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('What is chosen', () => {
  it('starts with a fee that is offered, under its year and with its amount', async () => {
    open();

    const field = await screen.findByLabelText(/^Frais/);

    expect(within(field).getByRole('group', { name: '2025-2026' })).toBeInTheDocument();
    expect(optionsOf(field).map((text) => text?.replace(/\s/g, ' '))).toEqual([
      'Sélectionner…',
      'Scolarité : 80,000 TND par mois',
      'Livres : 30,000 TND, une seule fois',
      'Scolarité : 80,000 TND par trimestre',
    ]);
  });

  it('is proposed from the fee: how many months, and from when', async () => {
    const { user } = open();

    await choose(user);

    expect(screen.getByLabelText('Nombre de mois')).toHaveValue('10');
    expect(screen.getByLabelText(/^Première échéance/)).toHaveValue('2026-09-05');
    const amount = screen.getByLabelText('Montant par mois');
    expect(amount).toHaveValue('');
    expect(amount).toHaveAccessibleDescription(/^Laissez vide pour 80,000.TND/);
  });

  it('is a class of the year of the fee, or one of the levels these classes have', async () => {
    const { user } = open();
    await choose(user);
    expect(optionsOf(screen.getByLabelText(/^Classe/))).toEqual([
      'Sélectionner…',
      'CP A (CP)',
      'CP B (CP)',
      'CE1 A (CE1)',
    ]);

    await user.click(screen.getByRole('radio', { name: 'Tout un niveau' }));

    expect(optionsOf(screen.getByLabelText(/^Niveau/))).toEqual(['Sélectionner…', 'CP', 'CE1']);
  });

  it('is the level the fee is meant for, to begin with', async () => {
    const { user, sent } = open();

    await choose(user, 'f2');

    expect(screen.getByRole('radio', { name: 'Tout un niveau' })).toBeChecked();
    expect(screen.getByLabelText(/^Niveau/)).toHaveValue('CP');
    await go(user);
    await waitFor(() => expect(bodies(sent, CHECK)).toHaveLength(1));
    expect(bodies(sent, CHECK)[0]).toMatchObject({ feeTypeId: 'f2', level: 'CP' });
    expect(bodies(sent, CHECK)[0]).not.toHaveProperty('classId');
  });

  it('says that no class is of the year of the fee', async () => {
    const { user } = open();

    await choose(user, 'f0');

    expect(screen.getByRole('alert')).toHaveTextContent(
      "Aucune classe en 2025-2026, l'année de ce frais.",
    );
    expect(screen.getByLabelText('Nombre de trimestres')).toHaveValue('1');
    expect(optionsOf(screen.getByLabelText('Nombre de trimestres'))).toHaveLength(4);
  });

  it('is asked for when it is missing', async () => {
    const { user, sent } = open();
    await screen.findByLabelText(/^Frais/);
    await go(user);
    expect(screen.getByLabelText(/^Frais/)).toHaveAccessibleDescription(
      'Faites un choix dans la liste.',
    );

    await choose(user);
    await user.clear(screen.getByLabelText(/^Première échéance/));
    await go(user);

    expect(screen.getByLabelText(/^Classe/)).toHaveAccessibleDescription(
      'Faites un choix dans la liste.',
    );
    expect(screen.getByLabelText(/^Première échéance/)).toHaveAccessibleDescription(
      /Choisissez une date\./,
    );
    expect(bodies(sent, CHECK)).toEqual([]);
  });

  it('is refused under the field that is wrong', async () => {
    const { user } = open({
      [`POST ${CHECK}`]: () => refuseWith(400, 'FEE_ADVANCE_EXCEEDS_AMOUNT'),
    });
    await choose(user, 'f1', 'c1');
    await user.type(screen.getByLabelText("Avance à l'inscription"), '900');

    await go(user);

    await waitFor(() =>
      expect(screen.getByLabelText("Avance à l'inscription")).toHaveAccessibleDescription(
        /L'avance dépasse le total du frais\./,
      ),
    );
    expect(screen.getByLabelText("Avance à l'inscription")).toBeInvalid();
    expect(screen.queryByText(/n'est pas prête/)).toBeNull();
  });

  it('stays when the API does not answer, which the page tells', async () => {
    const { user } = open({ [`POST ${CHECK}`]: () => refuseWith(503, 'UNAVAILABLE') });
    await choose(user, 'f1', 'c1');

    await go(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(/^L'affectation n'est pas prête\./);
    expect(screen.getByLabelText(/^Classe/)).toHaveValue('c1');
  });
});

describe('What is checked before anything is written', () => {
  it('says who and how much, then gives the fee to these pupils', async () => {
    const { user, sent } = open();
    await choose(user, 'f1', 'c1');
    await go(user);

    const title = await screen.findByRole('heading', { name: "Vérifiez avant d'affecter" });
    expect(title).toHaveFocus();
    expect(
      screen.getByText(/^25 élèves, 10 échéances de 80,000.TND, 800,000.TND par élève$/),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Total à encaisser : 20.000,000.TND$/)).toBeInTheDocument();
    expect(title.parentElement).toHaveTextContent(/Scolarité 2026-2027$/);
    expect(screen.getAllByRole('row')).toHaveLength(11);
    expect(screen.getByRole('row', { name: /^Tranche 1 05\/01\/2026 80,000.TND$/ })).toBeVisible();
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.getByText('Élève numéro 25')).toBeInTheDocument();
    expect(bodies(sent, ASSIGN)).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Affecter le frais' }));

    await waitFor(() => expect(said()).toEqual(['Frais affecté à 25 élèves.']));
    expect(bodies(sent, ASSIGN)).toEqual([
      { feeTypeId: 'f1', classId: 'c1', installments: 10, firstDueDate: '2026-09-05' },
    ]);
    expect(bodies(sent, CHECK)).toEqual(bodies(sent, ASSIGN));
    expect(useRouter().push).toHaveBeenCalledWith('/frais/affectation');
  });

  it('counts the instalments that are not all the same', async () => {
    const [first, second] = PREVIEW.perStudent.installments;
    const { user } = open({
      [`POST ${CHECK}`]: () => ({
        ...PREVIEW,
        perStudent: { total: 100.001, installments: [first, { ...second, amount: 20.001 }] },
      }),
    });
    await choose(user, 'f1', 'c1');
    await go(user);

    expect(
      await screen.findByText(/^25 élèves, 2 échéances, 100,001.TND par élève$/),
    ).toBeInTheDocument();
  });

  it('is a scholarship when a zero was typed', async () => {
    const { user, sent } = open({
      [`POST ${CHECK}`]: () => ({ ...PREVIEW, perStudent: { total: 0, installments: [] } }),
    });
    await choose(user, 'f1', 'c1');
    await user.type(screen.getByLabelText('Montant par mois'), '0');
    await go(user);

    expect(await screen.findByText('Bourse : rien à payer')).toBeInTheDocument();
    expect(bodies(sent, CHECK)[0]).toMatchObject({ amount: 0 });
  });

  it('may be corrected: the choices are still there', async () => {
    const { user, sent } = open();
    await choose(user, 'f1', 'c2');
    await user.type(screen.getByLabelText('Montant par mois'), '75,5');
    await user.type(screen.getByLabelText("Avance à l'inscription"), '50');
    await go(user);

    await user.click(await screen.findByRole('button', { name: 'Modifier ces choix' }));

    expect(screen.getByLabelText(/^Frais/)).toHaveFocus();
    expect(screen.getByLabelText(/^Classe/)).toHaveValue('c2');
    expect(screen.getByLabelText('Montant par mois')).toHaveValue('75,500');
    expect(bodies(sent, CHECK)[0]).toMatchObject({ amount: 75.5, advanceAmount: 50 });
    expect(bodies(sent, ASSIGN)).toEqual([]);
  });

  it('is not lost by a link followed by mistake, until it is written', async () => {
    const unsaved = () => [...useUnsavedWork.getState().holders.values()];
    const { user } = open();
    await choose(user, 'f1');
    expect(unsaved()).toEqual([]);

    await choose(user, 'f1', 'c1');
    expect(unsaved()).toEqual(['typed']);
    await go(user);
    await user.click(await screen.findByRole('button', { name: 'Affecter le frais' }));

    await waitFor(() => expect(said()).toHaveLength(1));
    expect(unsaved()).toEqual([]);
  });

  it('says who has the fee already, and stops when everybody has', async () => {
    const { user } = open({
      [`POST ${CHECK}`]: () => ({ ...PREVIEW, students: [], alreadyAssigned: 25 }),
    });
    await choose(user, 'f1', 'c1');
    await go(user);

    expect(
      await screen.findByText("Tous ont déjà ce frais : il n'y a rien à affecter."),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Affecter le frais' })).toBeDisabled();
  });

  it('leaves out those it was taken back from, unless told otherwise', async () => {
    const before = [pupil('s90', 'Lina Ben Ali')];
    const { user, sent } = open({
      [`POST ${CHECK}`]: ({ body }) =>
        (body as { reassignCancelled?: boolean }).reassignCancelled
          ? { ...PREVIEW, students: [...PREVIEW.students, ...before] }
          : { ...PREVIEW, alreadyAssigned: 2, cancelledBefore: before },
      [`POST ${ASSIGN}`]: () => ({ created: 26, skipped: 2, cancelled: 0 }),
    });
    await choose(user, 'f1', 'c1');
    await go(user);
    expect(
      await screen.findByText('2 élèves ont déjà ce frais : rien ne change pour eux.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Ce frais a été retiré à Lina Ben Ali.')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Le lui affecter de nouveau' }));

    expect(await screen.findByText(/^26 élèves, /)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Affecter le frais' }));
    await waitFor(() => expect(said()).toEqual(['Frais affecté à 26 élèves.']));
    expect(bodies(sent, ASSIGN)[0]).toMatchObject({ reassignCancelled: true });
  });

  it('keeps what was checked when the next check fails', async () => {
    let isDown = false;
    const { user, sent } = open({
      [`POST ${CHECK}`]: () =>
        isDown
          ? refuseWith(503, 'UNAVAILABLE')
          : { ...PREVIEW, cancelledBefore: [pupil('s90', 'Lina Ben Ali')] },
    });
    await choose(user, 'f1', 'c1');
    await go(user);
    isDown = true;

    await user.click(await screen.findByRole('checkbox'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/^L'affectation n'est pas prête\./);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Affecter le frais' }));
    await waitFor(() => expect(bodies(sent, ASSIGN)).toHaveLength(1));
    expect(bodies(sent, ASSIGN)[0]).not.toHaveProperty('reassignCancelled');
  });

  it('names the class of each pupil of a level', async () => {
    const { user } = open({
      [`POST ${CHECK}`]: () => ({
        ...PREVIEW,
        students: [pupil('s1', 'Lina Ben Ali', 'CP A'), pupil('s2', 'Nour Trabelsi', 'CP B')],
      }),
    });
    await choose(user, 'f2');
    await go(user);

    expect(await screen.findByText('Nour Trabelsi, CP B')).toBeInTheDocument();
    expect(screen.getByText('Lina Ben Ali, CP A')).toBeInTheDocument();
  });

  it('is still there after a failure, which the page tells', async () => {
    const { user } = open({ [`POST ${ASSIGN}`]: () => refuseWith(503, 'UNAVAILABLE') });
    await choose(user, 'f1', 'c1');
    await go(user);

    await user.click(await screen.findByRole('button', { name: 'Affecter le frais' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Le frais n'est pas affecté\./);
    expect(screen.getByRole('button', { name: 'Affecter le frais' })).toBeEnabled();
    expect(useRouter().push).not.toHaveBeenCalled();
  });
});

describe('The page', () => {
  it('leads to the catalogue when no fee is offered', async () => {
    open({ 'GET /api/billing/fee-types': () => [{ ...TUITION, active: false }] });

    expect(await screen.findByText('Aucun frais à affecter')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ouvrir le référentiel' })).toHaveAttribute(
      'href',
      '/frais/types',
    );
  });

  it('is for the direction only', () => {
    signIn('TEACHER');
    const sent = fakeSchoolRoutes({});
    renderScreen(<AssignFeePage />);

    expect(screen.getByText('Seule la direction peut gérer les frais.')).toBeInTheDocument();
    expect(sent).toEqual([]);
  });
});
