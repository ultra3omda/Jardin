import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRouter } from '@/lib/api/__tests__/fake-navigation';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { ParentRelation } from '@/lib/api/parent-relations';
import type { StudentFile } from '@/lib/api/students';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';
import { StudentDetail } from '../[id]/student-detail';
import { aStudentFile } from './a-student';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

function link(id: string, firstName: string, overrides: Partial<ParentRelation> = {}) {
  return {
    id: `link-${id}`,
    parentUserId: id,
    studentId: 's1',
    relationType: 'MOTHER',
    isPrimaryContact: false,
    createdAt: '2025-09-01T08:00:00.000Z',
    parent: {
      id,
      firstName,
      lastName: 'Ben Ali',
      email: `${id}@famille.test`,
      isActive: true,
    },
    ...overrides,
  } as ParentRelation;
}

const MOTHER = link('mere', 'Salma', { isPrimaryContact: true });
const FATHER = link('pere', 'Karim', { relationType: 'FATHER' });
const account = (id: string, firstName: string) => ({
  id,
  firstName,
  lastName: 'Ben Ali',
  email: `${id}@famille.test`,
  role: 'PARENT',
  createdAt: '2025-09-01T08:00:00.000Z',
  deletedAt: null,
});

function school(
  links: ParentRelation[],
  overrides: Record<string, (request: SentRequest) => unknown> = {},
  file: StudentFile = aStudentFile(),
) {
  let current = links;
  const answer = () => ({ items: current, total: current.length });
  return fakeSchoolRoutes({
    'GET /api/students/s1': () => file,
    'GET /api/parent-relations': answer,
    'GET /api/parents': () => ({
      items: [account('mere', 'Salma'), account('pere', 'Karim'), account('oncle', 'Hédi')],
      total: 3,
    }),
    'POST /api/parent-relations': () => {
      current = [...current, link('oncle', 'Hédi', { relationType: 'LEGAL_GUARDIAN' })];
      return current.at(-1);
    },
    'PATCH /api/parent-relations/link-pere': () => FATHER,
    'DELETE /api/parent-relations/link-pere': () => {
      current = current.filter((l) => l.id !== 'link-pere');
      return null;
    },
    ...overrides,
  });
}

const sentTo = (sent: SentRequest[], method: string) => sent.filter((r) => r.method === method);

async function openParents() {
  const user = userEvent.setup();
  render(<StudentDetail id="s1" />, { wrapper: frenchTab() });
  const section = within(await screen.findByRole('region', { name: 'Parents et tuteurs' }));
  await waitFor(() => expect(section.queryByRole('status')).not.toBeInTheDocument());
  return { user, section };
}

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
  signIn('SCHOOL_ADMIN');
});
afterEach(closeSchool);

describe('The parents of a pupil', () => {
  it('are listed once, with who they are to the child', async () => {
    school([MOTHER, FATHER]);
    const { section } = await openParents();

    const [mother, father] = section.getAllByRole('listitem');
    expect(mother).toHaveTextContent(/Salma Ben Ali.*Contact principal.*Mère.*mere@famille.test/);
    expect(father).toHaveTextContent(/Karim Ben Ali.*Père/);
    expect(screen.getAllByText('Salma Ben Ali')).toHaveLength(1);
  });

  it('can be called, when the school has their number', async () => {
    const mother = { ...MOTHER, parent: { ...MOTHER.parent!, phone: '20 123 456' } };
    school([mother, { ...FATHER, parent: { ...FATHER.parent!, phone: null } }]);
    const { section } = await openParents();

    const numbers = section.getAllByRole('link');
    expect(numbers).toHaveLength(1);
    expect(numbers[0]).toHaveTextContent('20 123 456');
    expect(numbers[0]).toHaveAttribute('href', 'tel:20123456');
  });

  it('say that they have no address, rather than the one an import invented', async () => {
    const invented = 'parent-7f3a@import.invalid';
    school([link('mere', 'Salma', { parent: { ...MOTHER.parent!, email: invented } })], {
      'GET /api/parents': () => ({
        items: [{ ...account('oncle', 'Hédi'), email: invented }],
        total: 1,
      }),
    });
    const { user, section } = await openParents();
    expect(section.getByRole('listitem')).toHaveTextContent(/MèrePas d'adresse e-mail/);

    await user.click(section.getByRole('button', { name: 'Lier un parent' }));
    await user.click(within(screen.getByRole('dialog')).getByLabelText(/Compte parent/));

    expect(await screen.findByRole('option', { name: /Hédi Ben Ali/ })).toHaveTextContent(
      /Pas d'adresse e-mail/,
    );
    expect(screen.queryByText(new RegExp(invented))).not.toBeInTheDocument();
  });

  it('are linked by choosing an account of the school', async () => {
    const sent = school([MOTHER]);
    const { user, section } = await openParents();

    await user.click(section.getByRole('button', { name: 'Lier un parent' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Lier un parent' }));
    await user.click(dialog.getByLabelText(/Compte parent/));
    const accounts = (await screen.findAllByRole('option', { name: /famille.test/ })).map(
      (option) => option.textContent,
    );
    expect(accounts).toEqual([
      expect.stringContaining('pere@famille.test'),
      expect.stringContaining('oncle@famille.test'),
    ]);
    await user.click(screen.getByRole('option', { name: /Hédi Ben Ali/ }));
    await user.selectOptions(dialog.getByLabelText(/Lien avec/), 'LEGAL_GUARDIAN');
    await user.click(dialog.getByRole('button', { name: 'Lier ce parent' }));

    expect(await section.findByText('Hédi Ben Ali')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sentTo(sent, 'POST').map((r) => r.body)).toEqual([
      {
        parentUserId: 'oncle',
        studentId: 's1',
        relationType: 'LEGAL_GUARDIAN',
        isPrimaryContact: false,
      },
    ]);
  });

  it('are not said to have no account when the accounts could not be read', async () => {
    let isDown = true;
    const PARENTS = { items: [account('oncle', 'Hédi')], total: 1 };
    school([MOTHER], {
      'GET /api/parents': () => (isDown ? refuseWith(503, 'DOWN') : PARENTS),
    });
    const { user, section } = await openParents();

    await user.click(section.getByRole('button', { name: 'Lier un parent' }));
    const dialog = within(screen.getByRole('dialog'));
    const retry = await dialog.findByRole('button', { name: 'Réessayer' });
    expect(dialog.queryByLabelText(/Compte parent/)).not.toBeInTheDocument();

    isDown = false;
    await user.click(retry);
    await user.click(await dialog.findByLabelText(/Compte parent/));
    expect(await screen.findByRole('option', { name: /Hédi/ })).toBeInTheDocument();
  });

  it('says why a link was refused, in the dialog', async () => {
    school([MOTHER], {
      'POST /api/parent-relations': () => refuseWith(400, 'PARENT_STUDENT_LINK_ALREADY_EXISTS'),
    });
    const { user, section } = await openParents();

    await user.click(section.getByRole('button', { name: 'Lier un parent' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByLabelText(/Compte parent/));
    await user.click(await screen.findByRole('option', { name: /Hédi/ }));
    await user.click(dialog.getByRole('button', { name: 'Lier ce parent' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(/déjà rattaché/);
  });

  it('are unlinked after a question that says what they lose', async () => {
    const sent = school([MOTHER, FATHER]);
    const { user, section } = await openParents();

    await user.click(await inMenu(user, 'Délier', 'Karim Ben Ali', section));
    const dialog = within(screen.getByRole('dialog', { name: 'Délier Karim Ben Ali ?' }));
    expect(dialog.getByText(/n'aura plus accès/)).toBeInTheDocument();
    expect(sentTo(sent, 'DELETE')).toEqual([]);
    await user.click(dialog.getByRole('button', { name: 'Délier' }));

    await waitFor(() => expect(section.queryByText('Karim Ben Ali')).not.toBeInTheDocument());
    expect(sentTo(sent, 'DELETE').map((r) => r.path)).toEqual(['/api/parent-relations/link-pere']);
  });

  it('says why an unlinking failed', async () => {
    school([FATHER], {
      'DELETE /api/parent-relations/link-pere': () =>
        refuseWith(403, 'X', 'Réservé à la direction.'),
    });
    const { user, section } = await openParents();

    await user.click(await inMenu(user, 'Délier', '', section));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Délier' }));

    await waitFor(() =>
      expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual([
        'Réservé à la direction.',
      ]),
    );
    expect(section.getByText('Karim Ben Ali')).toBeInTheDocument();
  });

  it('no longer counts on a closed account, and offers another principal contact', async () => {
    const closed = { ...MOTHER, parent: { ...MOTHER.parent!, isActive: false } };
    const sent = school([closed, FATHER]);
    const { user, section } = await openParents();

    const [mother] = section.getAllByRole('listitem');
    expect(mother).toHaveTextContent('Compte désactivé');
    expect(mother).not.toHaveTextContent('Contact principal');
    expect(section.getByText(/Aucun contact principal/)).toBeInTheDocument();

    await user.click(
      await inMenu(user, 'Choisir comme contact principal', 'Karim Ben Ali', section),
    );

    await waitFor(() =>
      expect(sentTo(sent, 'PATCH').map((r) => r.body)).toEqual([{ isPrimaryContact: true }]),
    );
  });

  it('tells that the contact address opens nothing as long as its account is not linked', async () => {
    school([], {}, aStudentFile({ parentEmail: 'pas.de.compte@famille.test' }));
    const { section } = await openParents();

    expect(
      section.getByText(/pas\.de\.compte@famille\.test.*ne donne pas accès/),
    ).toBeInTheDocument();
    expect(section.getByRole('link', { name: 'Parents' })).toHaveAttribute('href', '/parents');
  });

  it('are only read by the teacher of the class', async () => {
    signIn('TEACHER');
    const { email: _email, ...parent } = MOTHER.parent!;
    const { parentEmail: _contact, ...file } = aStudentFile();
    const sent = school([{ ...MOTHER, parent }], {}, file);
    const { section } = await openParents();

    expect(section.getByText('Salma Ben Ali')).toBeInTheDocument();
    expect(section.getAllByRole('button').map((button) => button.textContent)).toEqual(['Écrire']);
    expect(sent.some((r) => r.path === '/api/parents')).toBe(false);
  });

  it('can be written to from there, as long as their account is open', async () => {
    const closed = { ...FATHER, parent: { ...FATHER.parent!, isActive: false } };
    const sent = school([MOTHER, closed], {
      'POST /api/messaging/conversations': () => ({ id: 'c1' }),
    });
    const { user, section } = await openParents();
    expect(section.queryByRole('button', { name: /Écrire.*Karim/ })).not.toBeInTheDocument();

    await user.click(section.getByRole('button', { name: 'Écrire : Salma Ben Ali' }));

    await waitFor(() => expect(useRouter().push).toHaveBeenCalledWith('/messages/c1'));
    expect(sentTo(sent, 'POST').map((r) => r.body)).toEqual([{ recipientUserId: 'mere' }]);
  });

  it('are not offered to be written to by another family', async () => {
    signIn('PARENT');
    school([MOTHER]);
    const { section } = await openParents();

    expect(section.getByText('Salma Ben Ali')).toBeInTheDocument();
    expect(section.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says why nobody could be written to', async () => {
    school([MOTHER], {
      'POST /api/messaging/conversations': () => refuseWith(404, 'RECIPIENT_NOT_FOUND'),
    });
    const { user, section } = await openParents();
    useRouter().push.mockClear();

    await user.click(section.getByRole('button', { name: /^Écrire/ }));

    await waitFor(() => expect(useToastStore.getState().toasts).toHaveLength(1));
    expect(useRouter().push).not.toHaveBeenCalled();
  });
});
