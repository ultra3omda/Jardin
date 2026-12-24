import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { useToastStore } from '@/lib/ui/use-toast';
import { ClassPromotionClient } from '../promotion/class-promotion-client';
import { aClassPage } from './a-class';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const CLASSES = [
  aClassPage({ id: 'cp', name: 'CP-A', level: 'CP', schoolYear: '2026-2027', studentCount: 24 }),
  aClassPage({ id: 'six', name: '6e-A', level: '6e', schoolYear: '2026-2027', studentCount: 28 }),
  aClassPage({ id: 'ce', name: 'CE1-A', level: 'CE1', schoolYear: '2027-2028', studentCount: 0 }),
  aClassPage({ id: 'cp2', name: 'CP-A', level: 'CP', schoolYear: '2027-2028', studentCount: 0 }),
  aClassPage({ id: 'far', name: 'CE1-Z', level: 'CE1', schoolYear: '2028-2029', studentCount: 0 }),
];

const entry = (id: string, firstName: string, classId: string, className: string) => ({
  id,
  firstName,
  lastName: 'Gharbi',
  classId,
  className,
  photoUrl: null,
});
const row = (overrides: Record<string, unknown>) => ({
  fromClassId: 'cp',
  fromClassName: 'CP-A',
  studentCount: 24,
  action: 'PROMOTE',
  toClassId: 'ce',
  toClassName: 'CE1-A',
  isTargetMissing: false,
  ...overrides,
});
const PREVIEW = { plan: [row({})], total: 24, leftBehind: [] };
const past = (overrides: Record<string, unknown>) => ({
  id: 'p1',
  fromYear: '2025-2026',
  toYear: '2026-2027',
  studentCount: 51,
  executedAt: '2026-07-02T09:00:00.000Z',
  executedBy: { firstName: 'Rim', lastName: 'Gharbi' },
  undoneAt: null,
  canBeUndone: true,
  ...overrides,
});

function school(routes: Parameters<typeof fakeSchoolRoutes>[0] = {}) {
  return fakeSchoolRoutes({
    'GET /api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
    'GET /api/classes/promote/history': () => ({ items: [] }),
    'GET /api/students/directory': () => ({
      items: [
        entry('adam', 'Adam', 'cp', 'CP-A'),
        entry('lina', 'Lina', 'six', '6e-A'),
        entry('nour', 'Nour', 'ce', 'CE1-A'),
      ],
      total: 3,
    }),
    'POST /api/classes/promote/preview': () => PREVIEW,
    'POST /api/classes/promote/commit': () => ({ promoted: 24, graduated: 0, logId: 'p2' }),
    ...routes,
  });
}

async function openWizard() {
  const user = userEvent.setup();
  render(<ClassPromotionClient />, { wrapper: frenchTab() });
  await screen.findByLabelText('Année de départ');
  return user;
}

type User = ReturnType<typeof userEvent.setup>;
const press = (user: User, name: string) => user.click(screen.getByRole('button', { name }));

/** Chooses CE1-A for CP-A, and goes on to the summary. */
async function review(user: User) {
  await press(user, 'Continuer');
  await user.selectOptions(screen.getByLabelText(/^CP-A/), 'CE1-A (CE1)');
  await press(user, 'Prévisualiser');
  await screen.findByRole('heading', { name: /Vérification/ });
}

const bodyOf = (sent: SentRequest[], path: string) =>
  sent.find((request) => request.path === `/api/classes/promote/${path}`)?.body;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-06-20T10:00:00Z') });
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
  vi.useRealTimers();
});

describe('Choosing where each class goes', () => {
  it('opens on the year the pupils are in, and on the next one', async () => {
    school();
    const user = await openWizard();

    expect(screen.getByLabelText('Année de départ')).toHaveValue('2026-2027');
    expect(screen.getByLabelText("Année d'arrivée")).toHaveValue('2027-2028');

    await press(user, 'Continuer');
    expect(screen.getByLabelText(/^CP-A/)).toHaveAccessibleName(/24 élèves/);
    expect(
      within(screen.getByLabelText(/^CP-A/))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Ignorer cette classe', 'CE1-A (CE1)', 'CP-A (CP)', "Départ de l'établissement"]);
  });

  it('forgets the classes chosen when the year they belong to changes', async () => {
    const sent = school();
    const user = await openWizard();
    await press(user, 'Continuer');
    await user.selectOptions(screen.getByLabelText(/^CP-A/), 'CE1-A (CE1)');

    await press(user, 'Retour');
    await user.selectOptions(screen.getByLabelText("Année d'arrivée"), '2028-2029');
    await press(user, 'Continuer');
    expect(screen.getByLabelText(/^CP-A/)).toHaveDisplayValue('Ignorer cette classe');
    await press(user, 'Prévisualiser');

    await waitFor(() =>
      expect(bodyOf(sent, 'preview')).toEqual({
        fromYear: '2026-2027',
        toYear: '2028-2029',
        mapping: {},
        exceptions: {},
      }),
    );
  });

  it('lets a pupil go elsewhere than the class, to repeat the year for example', async () => {
    const sent = school();
    const user = await openWizard();
    await press(user, 'Continuer');
    await user.selectOptions(screen.getByLabelText(/^CP-A/), 'CE1-A (CE1)');

    await user.click(screen.getByRole('combobox', { name: 'Élève' }));
    // Nour is already in a class of the year to come.
    expect(screen.getAllByRole('option', { name: /Gharbi/ })).toHaveLength(2);
    await user.click(screen.getByRole('option', { name: /Adam Gharbi/ }));
    await user.selectOptions(screen.getByLabelText("Classe d'arrivée"), 'CP-A (CP)');
    await press(user, 'Ajouter');
    expect(screen.getByRole('button', { name: 'Retirer : Adam Gharbi' })).toBeInTheDocument();

    await press(user, 'Prévisualiser');
    await screen.findByRole('heading', { name: /Vérification/ });
    expect(screen.getByText(/Adam Gharbi/)).toHaveTextContent(/CP-A/);
    await press(user, 'Confirmer le passage');

    await waitFor(() =>
      expect(bodyOf(sent, 'commit')).toEqual({
        fromYear: '2026-2027',
        toYear: '2027-2028',
        mapping: { cp: 'ce' },
        exceptions: { adam: 'cp2' },
      }),
    );
  });
});

describe('Checking before the pupils move', () => {
  it('names the pupils who would be left without a class, and why', async () => {
    const left = (studentId: string, firstName: string, reason: string) => ({
      studentId,
      firstName,
      lastName: 'Gharbi',
      className: null,
      schoolYear: null,
      reason,
    });
    school({
      'POST /api/classes/promote/preview': () => ({
        ...PREVIEW,
        leftBehind: [left('nour', 'Nour', 'NO_CLASS'), left('sami', 'Sami', 'CLASS_DELETED')],
      }),
    });
    const user = await openWizard();
    await review(user);

    const warning = screen.getByRole('region', { name: /2 élèves.*aucune classe de 2027-2028/ });
    expect(warning).toHaveTextContent(/Sans classe.*Nour Gharbi.*classe supprimée.*Sami Gharbi/);
    expect(within(warning).getByRole('link', { name: /Nour Gharbi/ })).toHaveAttribute(
      'href',
      '/students/nour',
    );

    await press(user, 'Confirmer le passage');
    await screen.findByRole('heading', { name: /Passage effectué/ });
    expect(screen.getByRole('region', { name: /aucune classe de 2027-2028/ })).toBeInTheDocument();
  });

  it('cannot be confirmed while a class goes to one that is not there', async () => {
    school({
      'POST /api/classes/promote/preview': () => ({
        ...PREVIEW,
        plan: [row({ toClassName: null, isTargetMissing: true })],
      }),
    });
    const user = await openWizard();
    await review(user);

    expect(screen.getByRole('row', { name: /CP-A/ })).toHaveTextContent(/n'existe pas/);
    expect(screen.getByRole('button', { name: 'Confirmer le passage' })).toBeDisabled();
  });

  it('cannot be confirmed when nobody moves', async () => {
    school({
      'POST /api/classes/promote/preview': () => ({
        ...PREVIEW,
        plan: [row({ action: 'SKIP', toClassId: null, toClassName: null })],
        total: 0,
      }),
    });
    const user = await openWizard();
    await review(user);

    expect(screen.getByRole('button', { name: 'Confirmer le passage' })).toBeDisabled();
    expect(screen.getByText(/Aucun élève ne change de classe/)).toBeInTheDocument();
  });

  it('says why the school refused', async () => {
    school({
      'POST /api/classes/promote/commit': () =>
        refuseWith(400, 'NOTHING_TO_PROMOTE', 'Aucun élève à faire passer.'),
    });
    const user = await openWizard();
    await review(user);
    await press(user, 'Confirmer le passage');

    expect(await screen.findByRole('alert')).toHaveTextContent(/Aucun élève/);
  });
});

describe('Once the pupils have moved', () => {
  it('says how many moved, and what does not follow them', async () => {
    school({
      'POST /api/classes/promote/commit': () => ({ promoted: 52, graduated: 28, logId: 'p2' }),
    });
    const user = await openWizard();
    await review(user);
    await press(user, 'Confirmer le passage');

    const done = await screen.findByRole('region', { name: /Passage effectué/ });
    expect(done).toHaveTextContent(/24 élèves sont passés en 2027-2028\. 28 élèves ont quitté/);
    expect(
      within(done)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/classes', '/settings/grade-periods', '/frais/affectation']);
  });
});

describe('The promotions already done', () => {
  it('can be taken back after a question', async () => {
    let isUndone = false;
    const sent = school({
      'GET /api/classes/promote/history': () => ({
        items: [
          past(isUndone ? { undoneAt: '2027-06-20T10:00:00.000Z', canBeUndone: false } : {}),
          past({ id: 'p0', fromYear: '2024-2025', toYear: '2025-2026', canBeUndone: false }),
        ],
      }),
      'POST /api/classes/promote/p1/undo': () => {
        isUndone = true;
        return { restored: 48, left: 3 };
      },
    });
    const user = await openWizard();

    const list = within(await screen.findByRole('list', { name: 'Passages précédents' }));
    const [latest, oldest] = list.getAllByRole('listitem');
    expect(latest).toHaveTextContent(/2025-2026.*2026-2027.*51 élèves.*02\/07\/2026.*Rim Gharbi/);
    expect(within(oldest!).queryByRole('button')).not.toBeInTheDocument();

    await user.click(within(latest!).getByRole('button', { name: /^Annuler ce passage/ }));
    const question = screen.getByRole('dialog', { name: /Annuler ce passage/ });
    expect(bodyOf(sent, 'p1/undo')).toBeUndefined();
    await user.click(within(question).getByRole('button', { name: 'Annuler ce passage' }));

    expect(await list.findByText(/Annulé le 20\/06\/2027/)).toBeInTheDocument();
    expect(useToastStore.getState().toasts[0]?.message).toMatch(/48 élèves.*3/);
  });
});

describe('A promotion taken back right after', () => {
  it('no longer says that the pupils have moved', async () => {
    let state: 'none' | 'done' | 'undone' = 'none';
    school({
      'GET /api/classes/promote/history': () => ({
        items: state === 'none' ? [] : [past({ id: 'p2', canBeUndone: state === 'done' })],
      }),
      'POST /api/classes/promote/commit': () => {
        state = 'done';
        return { promoted: 24, graduated: 0, logId: 'p2' };
      },
      'POST /api/classes/promote/p2/undo': () => {
        state = 'undone';
        return { restored: 24, left: 0 };
      },
    });
    const user = await openWizard();
    await review(user);
    await press(user, 'Confirmer le passage');
    await screen.findByRole('region', { name: /Passage effectué/ });

    await user.click(await screen.findByRole('button', { name: /^Annuler ce passage/ }));
    const question = screen.getByRole('dialog', { name: /Annuler ce passage/ });
    await user.click(within(question).getByRole('button', { name: 'Annuler ce passage' }));

    expect(await screen.findByLabelText('Année de départ')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Passage effectué/ })).not.toBeInTheDocument();
  });
});

describe('Who can move a class', () => {
  it('is the direction only: nothing is asked for the others', () => {
    signIn('TEACHER');
    const sent = school();
    render(<ClassPromotionClient />, { wrapper: frenchTab() });

    expect(screen.getByText(/réservé à la direction/)).toBeInTheDocument();
    expect(sent).toEqual([]);
  });
});
