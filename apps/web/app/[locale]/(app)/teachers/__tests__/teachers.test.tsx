import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { anAccount, closed } from '@/components/accounts/__tests__/an-account';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { useToastStore } from '@/lib/ui/use-toast';
import { choicesOf, inMenu } from '@/lib/test-utils/row-menu';
import TeachersPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

/** A school whose teachers change as the page asks. The API lists the closed accounts on request. */
function school(teachers = [anAccount('rim', 'Rim'), anAccount('sami', 'Sami')], routes?: Routes) {
  let current = teachers;
  const change = (id: string) => (request: SentRequest) => {
    const { isActive, ...names } = request.body as Record<string, unknown>;
    const access = isActive === undefined ? {} : isActive ? { deletedAt: null } : closed;
    current = current.map((t) => (t.id === id ? { ...t, ...names, ...access } : t));
    return current.find((t) => t.id === id);
  };
  return fakeSchoolRoutes({
    'GET /api/teachers': ({ query }) => {
      const isShown = (t: { deletedAt: string | null }) =>
        !t.deletedAt || query.get('includeInactive') === 'true';
      const items = current.filter(isShown);
      return { items, total: items.length };
    },
    'POST /api/teachers': ({ body }) => {
      const account = { ...anAccount('nour', 'Nour'), ...(body as object) };
      current = [...current, account];
      return { ...account, tempPassword: 'provisoire-1' };
    },
    'PATCH /api/teachers/rim': change('rim'),
    'PATCH /api/teachers/sami': change('sami'),
    ...routes,
  });
}

async function openPage() {
  const user = userEvent.setup();
  render(<TeachersPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return user;
}

const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) });
const buttonOf = (row: string, name: string) => inMenu(userEvent, name, row);
const changesOf = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method !== 'GET')
    .map(({ method, path, body }) => [method, path, body]);
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('The subjects of a teacher', () => {
  it.each([
    ['PRIMARY_SCHOOL', 'Matières', 1],
    ['KINDERGARTEN', 'Matières', 0],
    ['KINDERGARTEN', 'Modifier', 1],
  ] as const)('in a %s, the menu of a line has « %s »: %i', async (type, name, count) => {
    inSchoolOf(type);
    school();
    await openPage();

    const choices = await choicesOf(userEvent, 'Rim');
    expect(choices.filter((choice) => choice === name)).toHaveLength(count);
  });
});

describe('Closing the account of a teacher', () => {
  it('asks first, and says what happens to the lessons', async () => {
    const sent = school();
    const user = await openPage();

    await user.click(await buttonOf('Rim', 'Désactiver'));

    const dialog = screen.getByRole('dialog', { name: /Rim Gharbi/ });
    expect(dialog).toHaveTextContent(/À réattribuer/);
    expect(dialog).toHaveTextContent(/contrats en cours s'arrêtent aujourd'hui/);
    expect(changesOf(sent)).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Désactiver' }));

    await waitFor(() =>
      expect(changesOf(sent)).toEqual([['PATCH', '/api/teachers/rim', { isActive: false }]]),
    );
    expect(await within(await findRow('Rim')).findByText('Compte désactivé')).toBeInTheDocument();
  });

  it('keeps closed accounts at the end of the list, and opens them again', async () => {
    const sent = school([anAccount('rim', 'Rim', closed), anAccount('sami', 'Sami')]);
    const user = await openPage();

    const names = screen.getAllByRole('row').slice(1);
    expect(names.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Sami'),
      expect.stringContaining('Rim'),
    ]);
    expect(within(rowOf('Rim')).getAllByRole('button')).toHaveLength(1);

    await user.click(within(rowOf('Rim')).getByRole('button', { name: /^Réactiver/ }));

    expect(await buttonOf('Rim', 'Désactiver')).toBeInTheDocument();
    expect(changesOf(sent)).toEqual([['PATCH', '/api/teachers/rim', { isActive: true }]]);
  });

  it('says why the server refused', async () => {
    school(undefined, {
      'PATCH /api/teachers/rim': () => refuseWith(409, 'LAST_ONE', 'Rim a encore des cours.'),
    });
    const user = await openPage();

    await user.click(await buttonOf('Rim', 'Désactiver'));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Désactiver' }),
    );

    await waitFor(() => expect(toasts()).toEqual(['Rim a encore des cours.']));
  });
});

describe('Correcting the account of a teacher', () => {
  const inWindow = () => within(screen.getByRole('dialog', { name: "Modifier l'enseignant" }));

  it('sends only what was touched, the address included', async () => {
    const sent = school();
    const user = await openPage();

    await user.click(await buttonOf('Rim', 'Modifier'));
    const address = inWindow().getByLabelText('E-mail');
    expect(address).toHaveAccessibleDescription(/elle en choisit un autre/);
    await user.clear(address);
    await user.type(address, 'r.gharbi@ecole.test');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(toasts()).toEqual(['Enseignant enregistré.']));
    expect(changesOf(sent)).toEqual([
      ['PATCH', '/api/teachers/rim', { email: 'r.gharbi@ecole.test' }],
    ]);
  });

  it('corrects a phone number, and takes one out', async () => {
    const sent = school([anAccount('rim', 'Rim', { phone: '+216 22 345 678' })]);
    const user = await openPage();
    const phone = () => inWindow().getByLabelText('Téléphone (facultatif)');
    const save = () => user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await user.click(await buttonOf('Rim', 'Modifier'));
    await user.clear(phone());
    await user.type(phone(), '22');
    await save();
    expect(await inWindow().findByText('Un numéro a au moins 8 chiffres.')).toBeInTheDocument();
    await user.clear(phone());
    await save();

    await waitFor(() =>
      expect(changesOf(sent)).toEqual([['PATCH', '/api/teachers/rim', { phone: null }]]),
    );
  });

  it('does not ask for the address of an account that has none yet', async () => {
    const sent = school([anAccount('sami', 'Sami', { email: 'sami@ecole.invalid' })]);
    const user = await openPage();

    await user.click(await buttonOf('Sami', 'Modifier'));
    const address = inWindow().getByLabelText('E-mail');
    expect(address).toHaveValue('');
    expect(address).toHaveAccessibleDescription(/pas encore d'adresse e-mail/);
    await user.type(inWindow().getByLabelText('Prénom'), ' Ali');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(changesOf(sent)).toEqual([['PATCH', '/api/teachers/sami', { firstName: 'Sami Ali' }]]),
    );
  });

  it('keeps what was typed when the server refuses, and says why', async () => {
    school(undefined, { 'PATCH /api/teachers/rim': () => refuseWith(409, 'EMAIL_ALREADY_USED') });
    const user = await openPage();

    await user.click(await buttonOf('Rim', 'Modifier'));
    await user.type(inWindow().getByLabelText('Prénom'), 'a');
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    expect(await inWindow().findByRole('alert')).toHaveTextContent(/déjà utilisée/);
    expect(inWindow().getByLabelText('Prénom')).toHaveValue('Rima');
  });

  it('sends nothing when nothing was touched', async () => {
    const sent = school();
    const user = await openPage();

    await user.click(await buttonOf('Rim', 'Modifier'));
    await user.click(inWindow().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changesOf(sent)).toEqual([]);
  });
});

describe('Opening the account of a teacher', () => {
  async function add(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Ajouter un enseignant' }));
    await user.type(screen.getByLabelText('Prénom'), 'Nour');
    await user.type(screen.getByLabelText('Nom'), 'Trabelsi');
    await user.type(screen.getByLabelText('E-mail'), 'nour@ecole.test');
    await user.click(screen.getByRole('button', { name: 'Créer' }));
  }

  it('leaves the temporary password on screen until it has been written down', async () => {
    school();
    const user = await openPage();
    await add(user);

    const dialog = await screen.findByRole('dialog', { name: 'Mot de passe temporaire' });
    expect(dialog).toHaveTextContent('provisoire-1');

    await user.keyboard('{Escape}');
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    expect(screen.getByText('provisoire-1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: "J'ai noté le mot de passe" }));
    expect(screen.queryByText('provisoire-1')).not.toBeInTheDocument();
    expect(await findRow('Nour')).toBeInTheDocument();
  });

  it('keeps what was typed when the address is taken, and says so', async () => {
    school(undefined, {
      'POST /api/teachers': () => refuseWith(409, 'EMAIL_ALREADY_USED', 'Adresse déjà utilisée.'),
    });
    const user = await openPage();
    await add(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(/déjà utilisée/);
    expect(screen.getByLabelText('E-mail')).toHaveValue('nour@ecole.test');
  });
});

describe('Subjects of a teacher', () => {
  const subjects = {
    'GET /api/subjects': () => ({
      items: [
        {
          id: 'math',
          name: 'Mathématiques',
          code: 'MATH',
          emoji: '🔢',
          coefficient: 2,
          levels: [],
        },
        { id: 'arabe', name: 'Arabe', code: 'AR', emoji: null, coefficient: 2, levels: [] },
      ],
      total: 2,
    }),
    'GET /api/teachers/rim/subjects': () => ({
      items: [{ subjectId: 'math', name: 'Mathématiques', emoji: '🔢' }],
    }),
    'PATCH /api/teachers/rim/subjects': () => ({ items: [] }),
  };

  async function openSubjects(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await buttonOf('Rim', 'Matières'));
    return screen.getByRole('dialog', { name: /Rim Gharbi/ });
  }

  it('offers nothing to save while the current subjects could not be read', async () => {
    let isDown = true;
    const sent = school(undefined, {
      ...subjects,
      'GET /api/teachers/rim/subjects': () =>
        isDown ? refuseWith(503, 'DOWN') : subjects['GET /api/teachers/rim/subjects'](),
    });
    const user = await openPage();
    const dialog = await openSubjects(user);

    const retry = await within(dialog).findByRole('button', { name: 'Réessayer' });
    expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument();

    isDown = false;
    await user.click(retry);

    expect(await within(dialog).findByLabelText(/Mathématiques/)).toBeChecked();
    await user.click(within(dialog).getByLabelText('Arabe'));
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(changesOf(sent)).toEqual([
        ['PATCH', '/api/teachers/rim/subjects', { subjectIds: ['math', 'arabe'] }],
      ]),
    );
  });

  it('shows where to add them when the school has none', async () => {
    school(undefined, {
      ...subjects,
      'GET /api/subjects': () => ({ items: [], total: 0 }),
      'GET /api/teachers/rim/subjects': () => ({ items: [] }),
    });
    const user = await openPage();
    const dialog = await openSubjects(user);

    expect(await within(dialog).findByRole('link', { name: /matières/i })).toHaveAttribute(
      'href',
      '/settings/subjects',
    );
    expect(within(dialog).queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument();
  });
});

const findRow = (name: string) => screen.findByRole('row', { name: new RegExp(name) });
