import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps, ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import fr from '@/messages/fr.json';

import ForgotPasswordPage from './forgot-password/page';
import AuthLayout from './layout';
import LoginPage from './login/page';
import RegisterPage from './register/page';
import ResetPasswordPage from './reset-password/page';
import TenantLoginPage from './t/[slug]/login/page';
import TenantNotFound from './t/[slug]/not-found';
import VerifyEmailPage from './verify-email/page';

const push = vi.fn();
let query = '';

type LinkProps = ComponentProps<'a'> & { locale?: string; replace?: boolean };

vi.mock('@/i18n/routing', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/register',
  // As the real one does, puts the language in front of the address.
  Link: ({ locale, replace: _replace, ...props }: LinkProps) => (
    <a {...props} href={locale ? `/${locale}${props.href}` : props.href} />
  ),
}));
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => new URLSearchParams(query),
}));

const TOKEN = 'token=0123456789abcdefghij';
const server = vi.fn<typeof fetch>();

function answer(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function show(Page: ComponentType, search = ''): void {
  query = search;
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <Page />
    </NextIntlClientProvider>,
  );
}

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const link = (name: string | RegExp) => screen.getByRole('link', { name });
const fill = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function signIn(): Promise<void> {
  fill('Email', 'direction@ecole.example');
  fill('Mot de passe', 'Secret-123');
  await click('Se connecter');
}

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

describe('every page around the sign-in', () => {
  const inFrame = (Page: ComponentType) =>
    function FramedPage() {
      return (
        <AuthLayout>
          <Page />
        </AuthLayout>
      );
    };

  it.each([
    [LoginPage, '', 'Bienvenue'],
    [ForgotPasswordPage, '', 'Mot de passe oublié'],
    [RegisterPage, '', 'Inscription sur invitation'],
    [RegisterPage, TOKEN, 'Créer un établissement'],
    [ResetPasswordPage, '', 'Lien invalide'],
    [ResetPasswordPage, TOKEN, 'Nouveau mot de passe'],
    [TenantNotFound, '', 'École introuvable'],
  ])('has the title of its form as only main title: %o %s', (Page, search, title) => {
    show(inFrame(Page), search);
    const titles = screen.getAllByRole('heading', { level: 1 });
    expect(titles.map(({ textContent }) => textContent)).toEqual([title]);
  });

  it('can be read in another language without losing the invitation', () => {
    show(inFrame(RegisterPage), TOKEN);

    const languages = within(screen.getByRole('group', { name: 'Langue du site' }));

    expect(languages.getByRole('link', { name: 'العربية' })).toHaveAttribute(
      'href',
      `/ar/register?${TOKEN}`,
    );
    expect(languages.getByRole('link', { name: 'Français' })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('tells about the cookies', () => {
    show(inFrame(LoginPage));
    expect(screen.getByRole('region', { name: fr.cookies.label })).toBeInTheDocument();
  });
});

describe('the login page', () => {
  const session = {
    accessToken: 'token',
    user: { id: 'u1', role: 'SCHOOL_ADMIN' },
    tenant: { id: 't1', slug: 'demo' },
  };

  it.each([
    ['the dashboard', '', '/dashboard'],
    ['the page asked for', 'next=/students?page=2', '/students?page=2'],
    ['that page once, not /fr/fr/…, from an older link', 'next=/fr/dashboard', '/dashboard'],
    ['the dashboard when the link leads to another site', 'next=//evil.example', '/dashboard'],
  ])('opens %s after signing in', async (_, search, path) => {
    server.mockResolvedValue(answer(200, session));
    show(LoginPage, search);

    await signIn();

    expect(push).toHaveBeenCalledWith(path);
  });

  it('opens in the language chosen for the account', async () => {
    const account = { ...session, user: { ...session.user, locale: 'ar' } };
    server.mockResolvedValue(answer(200, account));
    show(LoginPage, 'next=/messages');

    await signIn();

    expect(push).toHaveBeenCalledWith('/messages', { locale: 'ar' });
  });

  it('stays in the language of the page for an account that never chose one', async () => {
    const account = { ...session, user: { ...session.user, locale: 'fr' } };
    server.mockResolvedValue(answer(200, account));
    show(LoginPage);

    await signIn();

    expect(push).toHaveBeenCalledWith('/dashboard');
  });

  it('does the same from the login page of a school', async () => {
    server.mockResolvedValue(answer(200, session));
    show(TenantLoginPage, 'next=/fr/messages');

    await signIn();

    expect(push).toHaveBeenCalledWith('/messages');
  });

  it.each([
    ['session-expired', 'Votre session a expiré, reconnectez-vous.'],
    ['password-changed', fr.errors.notice['password-changed']],
    ['account-deleted', 'Votre compte a été supprimé.'],
  ])('says why the person is there (%s)', (message, text) => {
    show(LoginPage, `message=${message}`);

    expect(screen.getByRole('status')).toHaveTextContent(text);
  });

  it.each(['', 'message=Appelez-le-0000', 'message=constructor', 'message=toString'])(
    'shows no other message (%s)',
    (search) => {
      show(LoginPage, search);

      expect(screen.queryByRole('status')).toBeNull();
    },
  );

  it('ties each error to its field and goes to the first one', async () => {
    show(LoginPage);

    await click('Se connecter');

    const email = screen.getByLabelText('Email');
    expect(email).toBeInvalid();
    expect(email).toHaveAccessibleDescription('Adresse email invalide');
    expect(email).toHaveFocus();
    expect(screen.getByLabelText('Mot de passe')).toHaveAccessibleDescription(
      'Mot de passe requis',
    );
  });

  it('tells a wrong password from a server that does not answer', async () => {
    server.mockResolvedValueOnce(answer(401, { message: 'Invalid credentials' }));
    server.mockResolvedValueOnce(answer(502, { code: 'UPSTREAM_UNAVAILABLE' }));
    show(LoginPage);

    await signIn();
    expect(screen.getByRole('alert')).toHaveTextContent('Email ou mot de passe incorrect.');

    await signIn();
    expect(screen.getByRole('alert')).toHaveTextContent(fr.errors.status.unavailable);
  });

  it('gives a way out to someone who lost the confirmation link', async () => {
    server.mockResolvedValue(answer(403, { code: 'EMAIL_NOT_VERIFIED' }));
    show(LoginPage);

    await signIn();

    const alert = within(screen.getByRole('alert'));
    expect(alert.getByRole('link', { name: 'Choisir un nouveau mot de passe' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('keeps asking for the school once it is needed', async () => {
    const body = { code: 'TENANT_SLUG_REQUIRED', availableTenantSlugs: ['jasmin', 'olivier'] };
    server.mockResolvedValueOnce(answer(400, body));
    server.mockResolvedValueOnce(answer(401, { message: 'Invalid credentials' }));
    show(LoginPage);

    await signIn();
    expect(screen.getByRole('alert')).toHaveTextContent('jasmin');
    fill(/établissement/, 'jasmin');
    await signIn();

    expect(screen.getByRole('alert')).toHaveTextContent('Email ou mot de passe incorrect.');
    expect(screen.getByLabelText(/établissement/)).toHaveValue('jasmin');
  });
});

describe('the page for a forgotten password', () => {
  it('moves to the result once the link is sent, and does not guess how long it lasts', async () => {
    server.mockResolvedValue(answer(204));
    show(ForgotPasswordPage);
    fill('Email', 'direction@ecole.example');

    await click('Envoyer le lien');

    expect(await screen.findByRole('heading', { name: 'Email envoyé' })).toHaveFocus();
    expect(document.body).not.toHaveTextContent('24 heures');
  });
});

describe('the page to choose a new password', () => {
  async function choose(): Promise<void> {
    fill('Nouveau mot de passe', 'Un-mot-de-passe-1');
    fill('Confirmer le mot de passe', 'Un-mot-de-passe-1');
    await click('Définir le nouveau mot de passe');
  }

  it('leads to the login page, which confirms the change', async () => {
    server.mockResolvedValue(answer(204));
    show(ResetPasswordPage, TOKEN);

    await choose();

    expect(push).toHaveBeenCalledWith('/login?message=password-changed');
  });

  it('offers another link when this one has expired', async () => {
    server.mockResolvedValue(answer(400, { code: 'PASSWORD_RESET_TOKEN_EXPIRED' }));
    show(ResetPasswordPage, TOKEN);

    await choose();

    const alert = within(screen.getByRole('alert'));
    expect(alert.getByText(/a expiré/)).toBeInTheDocument();
    expect(alert.getByRole('link', { name: 'Demander un nouveau lien' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });
});

describe('the page that confirms an address', () => {
  it('reads out the result', async () => {
    server.mockResolvedValue(answer(204));
    show(VerifyEmailPage, TOKEN);

    expect(await screen.findByRole('heading', { name: 'Email confirmé' })).toHaveFocus();
    expect(server).toHaveBeenCalledTimes(1);
  });

  it('does not send people to a profile they cannot open when the link has expired', async () => {
    server.mockResolvedValue(answer(400, { code: 'EMAIL_VERIFICATION_TOKEN_EXPIRED' }));
    show(VerifyEmailPage, TOKEN);

    expect(await screen.findByRole('heading', { name: 'Vérification impossible' })).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Ce lien de confirmation a expiré.');
    expect(link('Choisir un nouveau mot de passe')).toHaveAttribute('href', '/forgot-password');
    expect(document.body).not.toHaveTextContent('profil');
  });

  it('can be tried again when the server did not answer', async () => {
    server.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    server.mockResolvedValueOnce(answer(204));
    show(VerifyEmailPage, TOKEN);

    await userEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('heading', { name: 'Email confirmé' })).toBeInTheDocument();
  });
});

describe('the registration page', () => {
  it('leads someone without an invitation to a demo, and to the support address', () => {
    show(RegisterPage);

    expect(link('Demander une démo')).toHaveAttribute('href', '/#demo-form');
    expect(link('support@klasso.tn')).toHaveAttribute(
      'href',
      expect.stringMatching(/^mailto:support@klasso\.tn/),
    );
  });

  it('says why an invitation is refused, and shows a taken identifier under its field', async () => {
    server.mockResolvedValueOnce(answer(400, { code: 'INVITE_TOKEN_EXPIRED' }));
    server.mockResolvedValueOnce(answer(409, { code: 'TENANT_SLUG_TAKEN' }));
    show(RegisterPage, TOKEN);
    fill(/Nom de l/, 'École des Oliviers');
    fill('Slug', 'oliviers');
    fill('Prénom', 'Lina');
    fill('Nom', 'Ben Ali');
    fill('Email', 'lina@ecole.example');
    fill('Mot de passe', 'Un-mot-de-passe-1');

    await click("Créer l'établissement");
    expect(await screen.findByRole('alert')).toHaveTextContent(
      fr.errors.codes.INVITE_TOKEN_EXPIRED,
    );

    await click("Créer l'établissement");
    await vi.waitFor(() =>
      expect(screen.getByLabelText('Slug')).toHaveAccessibleDescription(/déjà utilisé/),
    );

    server.mockResolvedValueOnce(answer(400, { code: 'SLUG_RESERVED' }));
    fill('Slug', 'preprod');
    await click("Créer l'établissement");
    await vi.waitFor(() =>
      expect(screen.getByLabelText('Slug')).toHaveAccessibleDescription(/réservé/),
    );
  });
});
