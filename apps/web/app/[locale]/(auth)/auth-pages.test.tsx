import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps, ComponentType, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import fr from '@/messages/fr/index';

import ForgotPasswordPage from './forgot-password/page';
import AuthLayout from './layout';
import LoginPage from './login/page';
import RegisterPage from './register/page';
import ResetPasswordPage from './reset-password/page';
import TenantLoginPage from './t/[slug]/login/page';
import UnknownSchool from './t/not-found';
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

// What the server does for the pages of the site: the texts are already around each test.
vi.mock('next-intl/server', () => ({ setRequestLocale: () => {} }));
vi.mock('@/components/i18n/page-texts', () => ({
  PageTexts: ({ children }: { children: ReactNode }) => children,
}));

const TOKEN = 'token=0123456789abcdefghij';
const server = vi.fn<typeof fetch>();

function answer(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function show(Page: ComponentType, search = ''): void {
  query = search;
  window.history.replaceState(null, '', `/fr?${search}`);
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
  fill('E-mail', 'direction@ecole.example');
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
        <AuthLayout params={{ locale: 'fr' }}>
          <Page />
        </AuthLayout>
      );
    };

  it.each([
    [LoginPage, '', 'Bienvenue'],
    [ForgotPasswordPage, '', 'Mot de passe oublié'],
    [RegisterPage, '', 'Inscription sur invitation'],
    [ResetPasswordPage, '', 'Lien incomplet'],
    [ResetPasswordPage, TOKEN, 'Nouveau mot de passe'],
    [UnknownSchool, '', 'Établissement introuvable'],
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

    const email = screen.getByLabelText('E-mail');
    expect(email).toBeInvalid();
    expect(email).toHaveAccessibleDescription('Ce champ est obligatoire.');
    expect(email).toHaveFocus();
    expect(screen.getByLabelText('Mot de passe')).toHaveAccessibleDescription(
      'Ce champ est obligatoire.',
    );
  });

  it('tells a wrong password from a server that does not answer', async () => {
    server.mockResolvedValueOnce(answer(401, { message: 'Invalid credentials' }));
    server.mockResolvedValueOnce(answer(502, { code: 'UPSTREAM_UNAVAILABLE' }));
    show(LoginPage);

    await signIn();
    expect(screen.getByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect.');

    await signIn();
    expect(screen.getByRole('alert')).toHaveTextContent(fr.errors.status.unavailable);
  });

  it('says a wrong password under its field, which takes the focus back', async () => {
    server.mockResolvedValue(answer(401, { message: 'Invalid credentials' }));
    show(LoginPage);

    await signIn();

    const password = screen.getByLabelText('Mot de passe');
    expect(password).toBeInvalid();
    expect(password).toHaveAccessibleDescription(
      `E-mail ou mot de passe incorrect. ${fr.auth.checkOrReset}`,
    );
    expect(password).toHaveFocus();
  });

  it('asks to wait after too many tries, without calling it a mistake', async () => {
    server.mockResolvedValue(answer(429, { message: 'ThrottlerException: Too Many Requests' }));
    show(LoginPage);

    await signIn();

    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent(fr.errors.status['429']);
    expect(notice).toHaveClass('bg-caution-soft', 'text-caution');
    expect(screen.getByLabelText('Mot de passe')).toBeValid();
  });

  it('keeps the name of its button while the form is sent, and sends it once', async () => {
    server.mockReturnValue(new Promise(() => {}));
    show(LoginPage);

    await signIn();
    const button = screen.getByRole('button', { name: 'Se connecter' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);

    expect(server).toHaveBeenCalledTimes(1);
  });

  it('has one filled button, in the colour that acts and not in coral', () => {
    show(LoginPage);

    const filled = screen
      .getAllByRole('button')
      .filter(({ className }) => /(^|\s)bg-primary(\s|$)/.test(className));
    expect(filled.map(({ textContent }) => textContent)).toEqual(['Se connecter']);
  });

  it('gives a way out to someone who lost the confirmation link', async () => {
    server.mockResolvedValue(answer(403, { code: 'EMAIL_NOT_VERIFIED' }));
    show(LoginPage);

    await signIn();

    const alert = within(screen.getByRole('alert'));
    expect(alert.getByRole('link', { name: 'Choisissez un nouveau mot de passe' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('keeps asking for the school once it is needed', async () => {
    const availableTenants = [
      { slug: 'jasmin', name: 'École Les Jasmins' },
      { slug: 'olivier', name: 'Jardin des Oliviers' },
    ];
    const body = { code: 'TENANT_SLUG_REQUIRED', availableTenants };
    server.mockResolvedValueOnce(answer(400, body));
    server.mockResolvedValueOnce(answer(401, { message: 'Invalid credentials' }));
    show(LoginPage);

    await signIn();
    const choices = within(screen.getByLabelText('Établissement')).getAllByRole('option');
    expect(choices.map(({ textContent }) => textContent)).toEqual([
      'Sélectionner…',
      'École Les Jasmins',
      'Jardin des Oliviers',
    ]);
    fill('Établissement', 'jasmin');
    await signIn();

    expect(screen.getByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect.');
    expect(screen.getByLabelText('Établissement')).toHaveValue('jasmin');
  });

  it('forgets the schools of an address when another one is typed', async () => {
    const availableTenants = [
      { slug: 'jasmin', name: 'École Les Jasmins' },
      { slug: 'olivier', name: 'Jardin des Oliviers' },
    ];
    server.mockResolvedValueOnce(answer(400, { code: 'TENANT_SLUG_REQUIRED', availableTenants }));
    server.mockResolvedValueOnce(answer(401, { message: 'Invalid credentials' }));
    show(LoginPage);
    await signIn();
    fill('Établissement', 'jasmin');

    fill('E-mail', 'nadia@parent.example');
    expect(screen.queryByLabelText('Établissement')).not.toBeInTheDocument();
    await click('Se connecter');

    const [, request] = server.mock.lastCall!;
    expect(JSON.parse(String(request?.body))).toEqual({
      email: 'nadia@parent.example',
      password: 'Secret-123',
    });
  });
});

describe('the page for a forgotten password', () => {
  it('moves to the result once the link is sent, and does not guess how long it lasts', async () => {
    server.mockResolvedValue(answer(204));
    show(ForgotPasswordPage);
    fill('E-mail', 'direction@ecole.example');

    await click('Envoyer le lien');

    expect(await screen.findByRole('heading', { name: 'E-mail envoyé' })).toHaveFocus();
    expect(document.body).not.toHaveTextContent('24 heures');
  });
});

describe('the page to choose a new password', () => {
  async function choose(): Promise<void> {
    fill('Nouveau mot de passe', 'Un-mot-de-passe-1');
    fill('Confirmez le mot de passe', 'Un-mot-de-passe-1');
    await click('Enregistrer le mot de passe');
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

    expect(await screen.findByRole('heading', { name: 'Adresse confirmée' })).toHaveFocus();
    expect(server).toHaveBeenCalledTimes(1);
  });

  it('does not send people to a profile they cannot open when the link has expired', async () => {
    server.mockResolvedValue(answer(400, { code: 'EMAIL_VERIFICATION_TOKEN_EXPIRED' }));
    show(VerifyEmailPage, TOKEN);

    expect(await screen.findByRole('heading', { name: 'Adresse non confirmée' })).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Ce lien de confirmation a expiré.');
    expect(link('Choisissez un nouveau mot de passe')).toHaveAttribute('href', '/forgot-password');
    expect(document.body).not.toHaveTextContent('profil');
  });

  it('can be tried again when the server did not answer', async () => {
    server.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    server.mockResolvedValueOnce(answer(204));
    show(VerifyEmailPage, TOKEN);

    await userEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('heading', { name: 'Adresse confirmée' })).toBeInTheDocument();
  });
});
