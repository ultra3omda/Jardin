import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { anAccount, closed } from '@/components/accounts/__tests__/an-account';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { useRouter } from '@/lib/api/__tests__/fake-navigation';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { getStudent } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';
import ParentsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const SALMA = anAccount('salma', 'Salma', { role: 'PARENT', phone: '+216 22 345 678' });
const KARIM = anAccount('karim', 'Karim', { role: 'PARENT' });
/** Imported without an address: the import had to invent one. */
const WITHOUT_ADDRESS = { ...SALMA, email: 'parent-7f3a@import.invalid' };

function school(parents = [SALMA, KARIM], routes?: Routes) {
  let current = parents;
  return fakeSchoolRoutes({
    'GET /api/parents': ({ query }) => {
      const items = current.filter((p) => !p.deletedAt || query.get('includeInactive') === 'true');
      return { items, total: items.length };
    },
    'POST /api/parents': ({ body }) => ({
      ...anAccount('nour', 'Nour'),
      ...(body as object),
      tempPassword: 'provisoire-1',
    }),
    'PATCH /api/parents/salma': ({ body }) => {
      const { isActive, ...details } = body as Record<string, unknown>;
      const access = isActive === undefined ? {} : isActive ? { deletedAt: null } : closed;
      current = current.map((p) => (p.id === 'salma' ? { ...p, ...details, ...access } : p));
      return current.find((p) => p.id === 'salma');
    },
    ...routes,
  });
}

async function openPage() {
  const user = userEvent.setup();
  render(<ParentsPage />, { wrapper: frenchTab() });
  await screen.findByRole('list', { name: 'Parents' });
  return user;
}

const cardOf = (name: string) =>
  within(screen.getByText(new RegExp(`^${name} `)).closest('li') as HTMLElement);
const names = () =>
  within(screen.getByRole('list', { name: 'Parents' }))
    .getAllByRole('listitem')
    .map((card) => card.textContent);
const changesOf = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method !== 'GET')
    .map(({ method, path, body }) => [method, path, body]);

beforeEach(() => {
  goTo('/fr/parents');
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('The account of a parent', () => {
  async function edit(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await inMenu(user, 'Modifier', '', cardOf('Salma')));
    return within(screen.getByRole('dialog', { name: /Salma/ }));
  }

  it('can be corrected, and its phone emptied', async () => {
    const sent = school();
    const user = await openPage();
    const dialog = await edit(user);

    await user.clear(dialog.getByLabelText(/^Nom/));
    await user.type(dialog.getByLabelText(/^Nom/), 'Ben Ali');
    await user.clear(dialog.getByLabelText(/Téléphone/));
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Salma Ben Ali')).toBeInTheDocument();
    expect(changesOf(sent)).toEqual([
      ['PATCH', '/api/parents/salma', { lastName: 'Ben Ali', phone: null }],
    ]);
  });

  it('is given another address, after saying what follows', async () => {
    const sent = school();
    const user = await openPage();
    const dialog = await edit(user);

    const address = dialog.getByLabelText(/E-mail/);
    expect(address).toHaveValue('salma@ecole.test');
    expect(address).toHaveAccessibleDescription(/déconnectée/);
    await user.clear(address);
    await user.type(address, 'salma@famille.test');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('salma@famille.test')).toBeInTheDocument();
    expect(changesOf(sent)).toEqual([
      ['PATCH', '/api/parents/salma', { email: 'salma@famille.test' }],
    ]);
  });

  it('is corrected in the file of its child too, already read in this tab', async () => {
    let contact = 'salma@ecole.test';
    school(undefined, {
      'GET /api/students/lina': () => ({ id: 'lina', parentEmail: contact }),
    });
    function ContactOfLina() {
      const { data } = useResource(['student', 'lina'], (token) => getStudent(token, 'lina'));
      return <p>Contact de Lina : {data?.parentEmail}</p>;
    }
    const user = userEvent.setup();
    render(
      <>
        <ParentsPage />
        <ContactOfLina />
      </>,
      { wrapper: frenchTab() },
    );
    await screen.findByRole('list', { name: 'Parents' });
    await screen.findByText('Contact de Lina : salma@ecole.test');
    const dialog = await edit(user);

    contact = 'salma@famille.test';
    await user.clear(dialog.getByLabelText(/E-mail/));
    await user.type(dialog.getByLabelText(/E-mail/), contact);
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Contact de Lina : salma@famille.test')).toBeInTheDocument();
  });

  it('keeps its address: it cannot be emptied', async () => {
    const sent = school();
    const user = await openPage();
    const dialog = await edit(user);

    await user.clear(dialog.getByLabelText(/E-mail/));
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(dialog.getByLabelText(/E-mail/)).toHaveAccessibleDescription(/obligatoire/),
    );
    expect(changesOf(sent)).toEqual([]);
  });

  it('says that it has no address, rather than the one an import invented', async () => {
    const sent = school([WITHOUT_ADDRESS]);
    const user = await openPage();

    expect(cardOf('Salma').getByText("Pas d'adresse e-mail")).toBeInTheDocument();
    const dialog = await edit(user);
    expect(dialog.getByLabelText(/E-mail/)).toHaveValue('');
    expect(screen.queryByText(/import\.invalid/)).not.toBeInTheDocument();

    await user.type(dialog.getByLabelText(/E-mail/), 'salma@famille.test');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('salma@famille.test')).toBeInTheDocument();
    expect(changesOf(sent)).toEqual([
      ['PATCH', '/api/parents/salma', { email: 'salma@famille.test' }],
    ]);
  });

  it('can have its phone corrected while its address is still unknown', async () => {
    const sent = school([WITHOUT_ADDRESS]);
    const user = await openPage();
    const dialog = await edit(user);

    await user.clear(dialog.getByLabelText(/Téléphone/));
    await user.type(dialog.getByLabelText(/Téléphone/), '98 765 432');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('98 765 432')).toBeInTheDocument();
    expect(changesOf(sent)).toEqual([['PATCH', '/api/parents/salma', { phone: '98 765 432' }]]);
  });

  it('asks nothing of the server when nothing was corrected', async () => {
    const sent = school();
    const user = await openPage();
    const dialog = await edit(user);

    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changesOf(sent)).toEqual([]);
  });

  it('does not take a phone number that is not one', async () => {
    const sent = school();
    const user = await openPage();
    const dialog = await edit(user);

    await user.clear(dialog.getByLabelText(/Téléphone/));
    await user.type(dialog.getByLabelText(/Téléphone/), 'demain');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await dialog.findByText(/8 chiffres/)).toBeInTheDocument();
    expect(changesOf(sent)).toEqual([]);
  });

  it('is closed after a question, stays listed last, and can be reopened', async () => {
    const sent = school();
    const user = await openPage();

    await user.click(await inMenu(user, 'Désactiver', '', cardOf('Salma')));
    const question = screen.getByRole('dialog', { name: /Salma Gharbi/ });
    expect(question).toHaveTextContent(/enfants/);
    expect(changesOf(sent)).toEqual([]);
    await user.click(within(question).getByRole('button', { name: 'Désactiver' }));

    await waitFor(() => expect(names()[1]).toMatch(/Salma Gharbi.*Compte désactivé/));
    expect(cardOf('Salma').getAllByRole('button')).toHaveLength(1);

    await user.click(cardOf('Salma').getByRole('button', { name: /^Réactiver/ }));

    await waitFor(() => expect(names()[0]).toMatch(/Salma/));
    expect(changesOf(sent).map(([, , body]) => body)).toEqual([
      { isActive: false },
      { isActive: true },
    ]);
  });

  it('shows its temporary password until it has been written down', async () => {
    school();
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: 'Ajouter un parent' }));
    await user.type(screen.getByLabelText('Prénom'), 'Nour');
    await user.type(screen.getByLabelText('Nom'), 'Trabelsi');
    await user.type(screen.getByLabelText('E-mail'), 'nour@famille.test');
    await user.click(screen.getByRole('button', { name: 'Créer' }));

    expect(await screen.findByText('provisoire-1')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByText('provisoire-1')).toBeInTheDocument();
  });

  it('leads to a conversation with its owner', async () => {
    const sent = school(undefined, {
      'POST /api/messaging/conversations': () => ({ id: 'c1' }),
    });
    const user = await openPage();

    await user.click(cardOf('Karim').getByRole('button', { name: 'Écrire : Karim Gharbi' }));

    await waitFor(() => expect(useRouter().push).toHaveBeenCalledWith('/messages/c1'));
    expect(changesOf(sent)).toEqual([
      ['POST', '/api/messaging/conversations', { recipientUserId: 'karim' }],
    ]);
  });

  it('is found by name, by address or by phone', async () => {
    school();
    const user = await openPage();

    await user.type(screen.getByRole('searchbox'), '22 345');
    expect(names()).toEqual([expect.stringContaining('Salma')]);

    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'KARIM@');
    expect(names()).toEqual([expect.stringContaining('Karim')]);
  });
});

describe('The parents Klasso cannot write to', () => {
  const CLOSED = { ...WITHOUT_ADDRESS, ...closed, id: 'nour', firstName: 'Nour' };
  const filter = () => screen.queryByRole('checkbox', { name: /Sans adresse e-mail/ });

  it('are shown apart, until each of them has an address', async () => {
    school([WITHOUT_ADDRESS, KARIM, CLOSED]);
    const user = await openPage();

    expect(filter()).toHaveAccessibleName('Sans adresse e-mail (1)');
    await user.click(filter()!);

    expect(names()).toEqual([expect.stringContaining('Salma')]);
    expect(screen.getByText(/Rien de ce que Klasso envoie ne leur parvient/)).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe('/fr/parents?email=none');

    await user.click(await inMenu(user, 'Modifier', '', cardOf('Salma')));
    const dialog = within(screen.getByRole('dialog', { name: /Salma/ }));
    await user.type(dialog.getByLabelText(/E-mail/), 'salma@famille.test');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Tous les parents ont une adresse e-mail.')).toBeVisible();
    await user.click(filter()!);
    expect(names()).toHaveLength(3);
    expect(window.location.search).toBe('');
  });

  it('are the ones a link leads to', async () => {
    goTo('/fr/parents?email=none');
    school([WITHOUT_ADDRESS, KARIM]);
    await openPage();

    expect(names()).toEqual([expect.stringContaining('Salma')]);
    expect(filter()).toBeChecked();
  });

  it('are not spoken of when there is none', async () => {
    school([SALMA, KARIM, CLOSED]);
    await openPage();

    expect(filter()).not.toBeInTheDocument();
  });
});

describe('The children of a parent', () => {
  const LINA = { id: 'lina', firstName: 'Lina', lastName: 'Gharbi', classroom: 'CP-A' };
  const linkTo = (student: typeof LINA) => ({
    id: `link-${student.id}`,
    parentUserId: 'salma',
    studentId: student.id,
    relationType: 'MOTHER',
    isPrimaryContact: true,
    createdAt: '2026-09-01T08:00:00.000Z',
    student,
  });
  const childrenOf = (routes?: Routes) => {
    let links = [linkTo(LINA)];
    return school(undefined, {
      'GET /api/parent-relations': () => ({ items: links, total: links.length }),
      'DELETE /api/parent-relations/link-lina': () => {
        links = [];
        return null;
      },
      'POST /api/parent-relations': () => {
        links = [...links, linkTo({ ...LINA, id: 'adam', firstName: 'Adam' })];
        return links.at(-1);
      },
      'GET /api/students/directory': () => ({
        items: [
          { ...LINA, classId: 'c1', className: 'CP-A', photoUrl: null },
          {
            ...LINA,
            id: 'adam',
            firstName: 'Adam',
            classId: 'c2',
            className: 'CE1-B',
            photoUrl: null,
          },
        ],
        total: 2,
      }),
      ...routes,
    });
  };

  async function openChildren(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await inMenu(user, /enfants/, '', cardOf('Salma')));
    return within(screen.getByRole('dialog', { name: /Enfants de Salma/ }));
  }

  it('are not said to be none when they could not be read', async () => {
    let isDown = true;
    childrenOf({
      'GET /api/parent-relations': () =>
        isDown ? refuseWith(503, 'DOWN') : { items: [linkTo(LINA)], total: 1 },
    });
    const user = await openPage();
    const dialog = await openChildren(user);

    const retry = await dialog.findByRole('button', { name: 'Réessayer' });
    expect(dialog.queryByText(/Aucun enfant/)).not.toBeInTheDocument();

    isDown = false;
    await user.click(retry);
    expect(await dialog.findByText('Lina Gharbi')).toBeInTheDocument();
  });

  it('are detached after a question that says what the parent loses', async () => {
    const sent = childrenOf();
    const user = await openPage();
    const dialog = await openChildren(user);

    await user.click(await dialog.findByRole('button', { name: 'Délier : Lina Gharbi' }));
    const question = screen.getByRole('dialog', { name: /Délier Lina/ });
    expect(question).toHaveTextContent(/n'aura plus accès/);
    expect(changesOf(sent)).toEqual([]);

    await user.click(within(question).getByRole('button', { name: 'Délier' }));

    expect(await dialog.findByText(/Aucun enfant/)).toBeInTheDocument();
    expect(changesOf(sent)).toEqual([['DELETE', '/api/parent-relations/link-lina', undefined]]);
  });

  it('are attached one after the other, without leaving the dialog', async () => {
    const sent = childrenOf();
    const user = await openPage();
    const dialog = await openChildren(user);

    await user.click(await dialog.findByRole('combobox', { name: /Enfant/ }));
    await user.type(screen.getByRole('combobox', { name: 'Rechercher un élève' }), 'adam');
    await user.click(await screen.findByRole('option', { name: /Adam Gharbi/ }));
    await user.selectOptions(dialog.getByLabelText("Lien avec l'enfant"), 'Père');
    await user.click(dialog.getByRole('button', { name: 'Lier cet enfant' }));

    expect(await dialog.findByRole('button', { name: 'Délier : Adam Gharbi' })).toBeInTheDocument();
    expect(changesOf(sent)).toEqual([
      [
        'POST',
        '/api/parent-relations',
        { parentUserId: 'salma', studentId: 'adam', relationType: 'FATHER' },
      ],
    ]);
  });

  it('are not attached twice, and the refusal is told in the dialog', async () => {
    childrenOf({
      'POST /api/parent-relations': () => refuseWith(400, 'PARENT_STUDENT_LINK_ALREADY_EXISTS'),
    });
    const user = await openPage();
    const dialog = await openChildren(user);

    await user.click(await dialog.findByRole('combobox', { name: /Enfant/ }));
    await user.type(screen.getByRole('combobox', { name: 'Rechercher un élève' }), 'adam');
    await user.click(await screen.findByRole('option', { name: /Adam Gharbi/ }));
    await user.click(dialog.getByRole('button', { name: 'Lier cet enfant' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(/déjà rattaché/);
  });
});

describe('The letters beside a parent', () => {
  it('are two for a name in Latin letters, and one for a name written in Arabic', async () => {
    school([SALMA, { ...KARIM, firstName: 'منى', lastName: 'الغربي' }]);
    await openPage();

    const letters = within(screen.getByRole('list', { name: 'Parents' }))
      .getAllByRole('listitem')
      .map((line) => line.querySelector('[aria-hidden="true"]')?.textContent);

    expect(letters).toHaveLength(2);
    expect(letters).toEqual(expect.arrayContaining(['SG', 'م']));
  });
});
