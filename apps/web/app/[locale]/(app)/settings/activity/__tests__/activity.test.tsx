import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { SchoolActivity, SchoolActivityPage } from '@/lib/api/school-activity';

import ActivityPage from '../page';

const PUPIL = 'a'.repeat(24);
const CLASS_A = 'b'.repeat(24);
const CLASS_B = 'c'.repeat(24);
const DIRECTOR = { id: 'd'.repeat(24), name: 'Rim Gharbi', role: 'SCHOOL_ADMIN' } as const;
const TEACHER = { id: 'e'.repeat(24), name: 'Sami Jaziri', role: 'TEACHER' } as const;
const PARENT = { id: 'f'.repeat(24), name: 'Nadia Ferchichi', role: 'PARENT' } as const;
const NAMES = { [PUPIL]: 'Lina Haddad', [CLASS_A]: 'CP A', [CLASS_B]: 'CE1 B' };

const aLine = (overrides: Partial<SchoolActivity> = {}): SchoolActivity => ({
  id: 'l1',
  action: 'student.deleted',
  resource: 'student',
  actor: DIRECTOR,
  ip: null,
  details: { studentId: PUPIL },
  listLengths: {},
  createdAt: '2026-10-05T07:30:00.000Z',
  ...overrides,
});

const aPage = (items: SchoolActivity[], total = items.length): SchoolActivityPage => ({
  items,
  names: NAMES,
  total,
  page: 1,
  pageSize: 25,
});

const JOURNAL = 'GET /api/audit';

function openPage(journal: (request: SentRequest) => unknown = () => aPage([aLine()])) {
  const sent = fakeSchoolRoutes({
    [JOURNAL]: journal,
    'GET /api/audit/people': () => [DIRECTOR, PARENT, TEACHER],
  });
  const user = userEvent.setup();
  render(<ActivityPage />, { wrapper: frenchTab() });
  return { sent, user };
}

/** What the last request to the journal asked for. */
const asked = (sent: SentRequest[]) =>
  Object.fromEntries(sent.filter(({ path }) => path === '/api/audit').at(-1)?.query ?? []);

const journal = () => screen.findByRole('table', { name: "Journal d'activité" });

/** The line of the journal that says so: the filter offers the same words. */
async function line(text: string) {
  const found = within(await journal())
    .getByText(text)
    .closest('tr');
  if (!found) throw new Error(`No line says "${text}"`);
  return within(found);
}

async function openDetails(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /^Détails/ }));
  return within(screen.getByRole('region', { name: /^Détails/ }));
}

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  inSchoolOf('PRIMARY_SCHOOL');
});
afterEach(() => {
  closeSchool();
  vi.clearAllMocks();
});

describe('The activity journal of a school', () => {
  it('says who did what, about whom and when, at the time of the school', async () => {
    openPage();

    const deleted = await line('Élève archivé');

    expect(deleted.getByText('Rim Gharbi')).toBeInTheDocument();
    expect(deleted.getByText('Direction')).toBeInTheDocument();
    expect(deleted.getByRole('link', { name: 'Lina Haddad' })).toHaveAttribute(
      'href',
      `/students/${PUPIL}`,
    );
    expect(deleted.getByText(/5 oct\. 2026.*08:30/)).toBeInTheDocument();
  });

  it('names Klasso when nobody of the school was signed in', async () => {
    openPage(() => aPage([aLine({ action: 'ops.tenant_admin.password_set', actor: null })]));

    const reset = await line('Mot de passe de la direction remplacé');

    expect(reset.getByText('Klasso')).toBeInTheDocument();
  });

  it('shows an action it does not know as it is written', async () => {
    openPage(() => aPage([aLine({ action: 'spaceship.landed', details: {} })]));

    expect(await screen.findByText('spaceship.landed')).toBeInTheDocument();
  });

  it('says which pupils of a class received a fee, and who had it already', async () => {
    const details = { classId: CLASS_A, studentIds: [PUPIL], created: 1, skipped: 24 };
    const { user } = openPage(() => aPage([aLine({ action: 'fee.assigned', details })]));
    const assigned = await line('Frais affecté');
    expect(assigned.getByRole('link', { name: 'Lina Haddad' })).toBeInTheDocument();

    const said = await openDetails(user);

    expect(said.getByText('Ont reçu le frais').nextSibling).toHaveTextContent('1');
    expect(said.getByText("L'avaient déjà").nextSibling).toHaveTextContent('24');
    expect(said.queryByText('Laissés de côté')).not.toBeInTheDocument();
  });

  it('opens the details on demand, with names in place of ids', async () => {
    const { user } = openPage(() =>
      aPage([
        aLine({
          action: 'student.updated',
          ip: '192.0.2.7',
          details: {
            studentId: PUPIL,
            fields: ['firstName', 'classId', 'status', 'medicalNotes'],
            values: {
              firstName: { from: 'Lina', to: '<b>Lena</b>' },
              classId: { from: CLASS_A, to: CLASS_B },
              status: { from: null, to: 'ACTIVE' },
            },
          },
        }),
      ]),
    );
    await line('Élève modifié');
    expect(screen.queryByText('CE1 B')).not.toBeInTheDocument();

    const details = await openDetails(user);

    const changed = within(details.getByRole('table', { name: 'Ce qui a changé' }));
    expect(changed.getByRole('row', { name: 'Classe CP A CE1 B' })).toBeInTheDocument();
    expect(changed.getByRole('row', { name: 'Prénom Lina <b>Lena</b>' })).toBeInTheDocument();
    expect(changed.getByRole('row', { name: /^Statut vide/ })).toBeInTheDocument();
    expect(changed.getByRole('row', { name: /contenu non conservé/ })).toBeInTheDocument();
    expect(details.getByText('192.0.2.7')).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });

  it('closes the details again', async () => {
    const { user } = openPage();
    const button = await screen.findByRole('button', { name: /^Détails/ });

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: /^Détails/ })).not.toBeInTheDocument();
  });

  it('says how many are left out of a long list', async () => {
    const { user } = openPage(() =>
      aPage([
        aLine({
          action: 'student.exported',
          details: { count: 150, studentIds: [PUPIL, 'z'.repeat(24)] },
          listLengths: { studentIds: 150 },
        }),
      ]),
    );

    const details = await openDetails(user);

    expect(details.getByText('Lina Haddad et 149 autres')).toBeInTheDocument();
  });

  it('never shows an id that has no name', async () => {
    const { user } = openPage(() =>
      aPage([aLine({ details: { studentId: 'z'.repeat(24), bulletinId: 'y'.repeat(24) } })]),
    );

    const details = await openDetails(user);

    expect(details.getByText('Aucun détail à montrer.')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/z{24}|y{24}/);
  });
});

describe('Looking for something in the journal', () => {
  it('asks for one person, one action and some days', async () => {
    const { sent, user } = openPage();
    await screen.findByRole('option', { name: 'Sami Jaziri' });

    await user.selectOptions(screen.getByLabelText('Personne'), 'Sami Jaziri');
    await user.selectOptions(screen.getByLabelText('Action'), 'Élève archivé');
    await user.type(screen.getByLabelText('Du'), '2026-10-01');
    await user.type(screen.getByLabelText('Au'), '2026-10-31');

    await waitFor(() =>
      expect(asked(sent)).toEqual({
        personId: TEACHER.id,
        action: 'student.deleted',
        from: '2026-10-01',
        to: '2026-10-31',
        page: '1',
        pageSize: '25',
      }),
    );
  });

  it('asks for everything about a subject', async () => {
    const { sent, user } = openPage();
    const actions = await screen.findByLabelText('Action');

    await user.selectOptions(actions, 'Élèves : tout');

    await waitFor(() => expect(asked(sent)).toMatchObject({ action: 'student.' }));
    // A subject with a single action has nothing to put together.
    expect(screen.queryByRole('option', { name: 'Imports : tout' })).not.toBeInTheDocument();
  });

  it('offers the actions by what they are about', async () => {
    openPage();

    const pupils = within(await screen.findByRole('group', { name: 'Élèves' }));
    const signIns = within(screen.getByRole('group', { name: 'Connexions' }));

    expect(pupils.getByRole('option', { name: 'Élève archivé' })).toHaveValue('student.deleted');
    expect(
      signIns.getByRole('option', { name: 'Connexion refusée : adresse non confirmée' }),
    ).toHaveValue('auth.login.blocked.email_unverified');
  });

  it('offers a nursery nothing about marks, homework or discipline', async () => {
    inSchoolOf('KINDERGARTEN');
    openPage();
    await journal();

    const subjects = within(screen.getByRole('combobox', { name: 'Action' }))
      .getAllByRole('group')
      .map((group) => group.getAttribute('label'));

    expect(subjects).toEqual(expect.arrayContaining(['Enfants', 'Groupes', 'Observations']));
    expect(
      subjects.filter((name) => /note|évaluation|bulletin|matière|période/i.test(name!)),
    ).toEqual([]);
    expect(subjects.filter((name) => /devoir|discipline/i.test(name!))).toEqual([]);
  });

  it('goes back to the first page when the question changes', async () => {
    const { sent, user } = openPage(() => aPage([aLine()], 60));
    await user.click(await screen.findByRole('button', { name: 'Suivant' }));
    await waitFor(() => expect(asked(sent)).toMatchObject({ page: '2' }));

    await user.selectOptions(screen.getByLabelText('Personne'), 'Rim Gharbi');

    await waitFor(() => expect(asked(sent)).toMatchObject({ page: '1', personId: DIRECTOR.id }));
  });

  it('tells an empty journal from a question without an answer', async () => {
    const { user } = openPage(() => aPage([]));
    expect(await screen.findByRole('status', { name: 'Aucune activité' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Action'), 'Élève archivé');

    expect(await screen.findByRole('status', { name: 'Aucun résultat' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
    expect(await screen.findByRole('status', { name: 'Aucune activité' })).toBeInTheDocument();
    expect(screen.getByLabelText('Action')).toHaveValue('');
  });

  it('offers to try again when the journal cannot be read', async () => {
    let isDown = true;
    const { user } = openPage(() => (isDown ? refuseWith(503, 'DOWN') : aPage([aLine()])));

    await user.click(await screen.findByRole('button', { name: 'Réessayer' }));
    isDown = false;
    await user.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('link', { name: 'Lina Haddad' })).toBeInTheDocument();
  });
});
