import { cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Locale } from '@/i18n';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { LOCALES, MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';
import fr from '@/messages/fr/index';

import RegisterPage from './page';

const push = vi.fn();
let query = '';

vi.mock('@/i18n/routing', () => ({
  useRouter: () => ({ push }),
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
}));
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => new URLSearchParams(query),
}));

const TOKEN = '0123456789abcdefghij';
const PASSWORD = 'Un-mot-de-passe-1';
const SESSION = {
  accessToken: 'token',
  user: { id: 'u1', role: 'SCHOOL_ADMIN' },
  tenant: { id: 't1', slug: 'oliviers' },
};
const BOUND = {
  bound: true,
  organizationName: 'École des Oliviers',
  invitedEmail: 'lina@ecole.example',
  intendedRole: 'SCHOOL_ADMIN',
};
const UNBOUND = { ...BOUND, bound: false, organizationName: null, invitedEmail: null };

const server = vi.fn<typeof fetch>();

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

function show(search = `token=${TOKEN}`, locale: Locale = 'fr'): void {
  query = search;
  renderInLocale(<RegisterPage />, locale);
}

const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const link = (name: string) => screen.getByRole('link', { name });
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const fill = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const lastRequest = () => {
  const [url, init] = server.mock.lastCall!;
  return { url, body: JSON.parse(String(init?.body)) as unknown };
};

beforeEach(() => {
  push.mockReset();
  server.mockReset();
  vi.stubGlobal('fetch', server);
});

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
  vi.unstubAllGlobals();
});

describe('the registration page, without an invitation', () => {
  it('leads to a demo, and to the support address', () => {
    show('');

    expect(link('Demander une démo')).toHaveAttribute('href', '/#demo-form');
    expect(link('support@klasso.tn')).toHaveAttribute(
      'href',
      expect.stringMatching(/^mailto:support@klasso\.tn/),
    );
    expect(server).not.toHaveBeenCalled();
  });
});

describe('the registration page, with an invitation to a school that exists', () => {
  it('names the school, and asks only for a name and a password', async () => {
    server.mockResolvedValueOnce(answer(200, BOUND));
    server.mockResolvedValueOnce(answer(201, SESSION));
    show();

    expect(await title('Rejoindre École des Oliviers')).toHaveFocus();
    expect(lastRequest()).toEqual({ url: '/api/auth/invites/lookup', body: { token: TOKEN } });
    expect(screen.queryByLabelText(/Nom de l.établissement/)).toBeNull();
    expect(screen.queryByLabelText("Code de l'établissement")).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();

    fill('Prénom', 'Lina');
    fill('Nom', 'Ben Ali');
    fill('Mot de passe', PASSWORD);
    await click("Rejoindre l'établissement");

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard'));
    expect(lastRequest()).toEqual({
      url: '/api/auth/register',
      body: {
        inviteToken: TOKEN,
        admin: {
          email: 'lina@ecole.example',
          firstName: 'Lina',
          lastName: 'Ben Ali',
          password: PASSWORD,
          locale: 'fr',
        },
      },
    });
  });

  it.each(LOCALES)('opens the account in the language of the page (%s)', async (locale) => {
    server.mockResolvedValueOnce(answer(200, BOUND));
    server.mockResolvedValueOnce(answer(201, SESSION));
    show(undefined, locale);
    const { auth, fields } = MESSAGES[locale];

    fireEvent.change(await screen.findByLabelText(fields.firstName), { target: { value: 'Lina' } });
    fill(fields.lastName, 'Ben Ali');
    fill(auth.password, PASSWORD);
    await click(auth.join.submit);

    await vi.waitFor(() => expect(lastRequest().body).toMatchObject({ admin: { locale } }));
  });

  it('shows the address that was invited, which cannot be changed', async () => {
    server.mockResolvedValueOnce(answer(200, BOUND));
    show();

    await title('Rejoindre École des Oliviers');

    const email = screen.getByLabelText('E-mail');
    expect(email).toHaveValue('lina@ecole.example');
    expect(email).toHaveAttribute('readonly');
    expect(email).toHaveAccessibleDescription(/invitation/);
  });

  it('keeps what was typed when the server refuses it, and says why', async () => {
    server.mockResolvedValueOnce(answer(200, BOUND));
    server.mockResolvedValueOnce(answer(409, { code: 'INVITEE_ALREADY_HAS_ACCOUNT' }));
    show();
    await title('Rejoindre École des Oliviers');
    fill('Prénom', 'Lina');
    fill('Nom', 'Ben Ali');
    fill('Mot de passe', PASSWORD);

    await click("Rejoindre l'établissement");

    expect(await screen.findByRole('alert')).toHaveTextContent(
      fr.errors.codes.INVITEE_ALREADY_HAS_ACCOUNT,
    );
    expect(screen.getByLabelText('Prénom')).toHaveValue('Lina');
    expect(push).not.toHaveBeenCalled();
  });
});

describe('the registration page, with an invitation to create a school', () => {
  const CODE = "Code de l'établissement";

  async function fillSchool(): Promise<void> {
    await title('Créer un établissement');
    fill(/Nom de l/, 'École des Oliviers');
    fill(CODE, 'oliviers');
    fill("Type d'établissement", 'PRIMARY_SCHOOL');
    fill('Prénom', 'Lina');
    fill('Nom', 'Ben Ali');
    fill('Mot de passe', PASSWORD);
  }

  it('asks for the school too, and for an address when the invitation names none', async () => {
    server.mockResolvedValueOnce(answer(200, UNBOUND));
    server.mockResolvedValueOnce(answer(201, SESSION));
    show();
    await fillSchool();
    expect(screen.getByLabelText('E-mail')).not.toHaveAttribute('readonly');
    fill('E-mail', 'lina@ecole.example');

    await click("Créer l'établissement");

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard'));
    expect(lastRequest().body).toMatchObject({
      tenant: {
        name: 'École des Oliviers',
        slug: 'oliviers',
        type: 'PRIMARY_SCHOOL',
        locale: 'fr',
      },
      admin: { email: 'lina@ecole.example', locale: 'fr' },
    });
  });

  it('proposes a code made from the name, until somebody writes their own', async () => {
    server.mockResolvedValueOnce(answer(200, UNBOUND));
    show();
    await title('Créer un établissement');

    fill(/Nom de l/, 'École du Sacré-Cœur');
    expect(screen.getByLabelText(CODE)).toHaveValue('ecole-du-sacre-coeur');

    fill(CODE, 'sacre-coeur');
    fill(/Nom de l/, 'École privée du Sacré-Cœur');
    expect(screen.getByLabelText(CODE)).toHaveValue('sacre-coeur');
  });

  it('lets the direction say which kind of school it is, instead of guessing', async () => {
    server.mockResolvedValueOnce(answer(200, UNBOUND));
    show();
    await fillSchool();
    fill('E-mail', 'lina@ecole.example');
    fill("Type d'établissement", '');

    await click("Créer l'établissement");

    await vi.waitFor(() =>
      expect(screen.getByLabelText("Type d'établissement")).toHaveAccessibleDescription(
        'Faites un choix dans la liste.',
      ),
    );
    expect(server).toHaveBeenCalledTimes(1);
  });

  it('locks the address of an invitation sent to somebody', async () => {
    server.mockResolvedValueOnce(answer(200, { ...UNBOUND, invitedEmail: 'lina@ecole.example' }));
    show();

    await title('Créer un établissement');

    expect(screen.getByLabelText('E-mail')).toHaveValue('lina@ecole.example');
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('readonly');
  });

  it('says why it is refused, and shows a taken identifier under its field', async () => {
    server.mockResolvedValueOnce(answer(200, UNBOUND));
    server.mockResolvedValueOnce(answer(400, { code: 'INVITE_TOKEN_EXPIRED' }));
    server.mockResolvedValueOnce(answer(409, { code: 'TENANT_SLUG_TAKEN' }));
    show();
    await fillSchool();
    fill('E-mail', 'lina@ecole.example');

    await click("Créer l'établissement");
    expect(await screen.findByRole('alert')).toHaveTextContent(
      fr.errors.codes.INVITE_TOKEN_EXPIRED,
    );

    await click("Créer l'établissement");
    await vi.waitFor(() =>
      expect(screen.getByLabelText(CODE)).toHaveAccessibleDescription(/déjà utilisé/),
    );

    server.mockResolvedValueOnce(answer(400, { code: 'SLUG_RESERVED' }));
    fill(CODE, 'preprod');
    await click("Créer l'établissement");
    await vi.waitFor(() =>
      expect(screen.getByLabelText(CODE)).toHaveAccessibleDescription(/réservé/),
    );
  });
});

describe('the registration page, with an invitation that opens nothing', () => {
  it('says so before anything is typed, and shows the ways out', async () => {
    server.mockResolvedValueOnce(answer(404, { code: 'INVITE_NOT_USABLE' }));
    show();

    expect(await title('Invitation inutilisable')).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent(fr.errors.codes.INVITE_NOT_USABLE);
    expect(link('Se connecter')).toHaveAttribute('href', '/login');
    expect(link('support@klasso.tn')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
    expect(screen.queryByLabelText('Mot de passe')).toBeNull();
  });

  it('does not ask for a password when the account cannot be opened from here', async () => {
    server.mockResolvedValueOnce(answer(200, { ...BOUND, intendedRole: 'TEACHER' }));
    show();

    await title('Invitation inutilisable');

    expect(screen.getByRole('alert')).toHaveTextContent(
      fr.errors.codes.INVITE_ROLE_NOT_SUPPORTED_FOR_REGISTER,
    );
  });

  it('can be tried again when the server did not answer', async () => {
    server.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    server.mockResolvedValueOnce(answer(200, BOUND));
    show();

    await title('Invitation non vérifiée');
    expect(screen.getByRole('alert')).toHaveTextContent(fr.errors.network);
    await click('Réessayer');

    expect(await title('Rejoindre École des Oliviers')).toBeInTheDocument();
  });
});
