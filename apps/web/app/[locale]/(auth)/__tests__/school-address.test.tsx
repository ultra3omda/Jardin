import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { router } from '@/lib/api/__tests__/fake-navigation';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { SchoolOfAddressProvider, type SchoolOfAddress } from '../_components/school-of-address';
import ForgotPasswordPage from '../forgot-password/page';
import LoginPage from '../login/page';
import ResetPasswordPage from '../reset-password/page';

let query = '';
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => new URLSearchParams(query),
}));

const PASSWORD = 'Un-mot-de-passe-1';
const OLIVIERS: SchoolOfAddress = { slug: 'oliviers', name: 'École Les Oliviers', logoUrl: null };
const SESSION = {
  accessToken: 'token',
  user: { id: 'u1', role: 'PARENT' },
  tenant: { id: 't1', slug: 'oliviers' },
};

const server = vi.fn<typeof fetch>();

const answers = (status: number, body?: unknown) =>
  server.mockResolvedValueOnce(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
const sent = (): unknown => JSON.parse(String(server.mock.lastCall![1]?.body));

/** The page under the address of the school: `/t/oliviers/…`. */
function showInSchool(Page: ComponentType, address = '', school = OLIVIERS): void {
  query = address;
  render(
    <SchoolOfAddressProvider school={school}>
      <Page />
    </SchoolOfAddressProvider>,
  );
}

const link = (name: string) => screen.getByRole('link', { name });
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  router.push.mockReset();
  server.mockReset();
  vi.stubGlobal('fetch', server);
});

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
  vi.unstubAllGlobals();
});

describe('the sign-in of a school, under its own address', () => {
  it('names the school, and signs in there without asking which one', async () => {
    answers(200, SESSION);
    showInSchool(LoginPage);

    expect(
      screen.getByRole('heading', { level: 1, name: 'École Les Oliviers' }),
    ).toBeInTheDocument();
    fill('E-mail', 'lina@ecole.example');
    fill('Mot de passe', PASSWORD);
    await click('Se connecter');

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith('/dashboard'));
    expect(sent()).toEqual({
      email: 'lina@ecole.example',
      password: PASSWORD,
      tenantSlug: 'oliviers',
    });
  });

  it('shows its logo, which says nothing more than the name beside it', () => {
    showInSchool(LoginPage, '', { ...OLIVIERS, logoUrl: 'https://klasso.tn/logo.png' });

    expect(screen.getByRole('presentation')).toHaveAttribute('src', 'https://klasso.tn/logo.png');
  });

  it('welcomes everybody while nobody can tell its name', () => {
    showInSchool(LoginPage, '', { ...OLIVIERS, name: null });

    expect(screen.getByRole('heading', { level: 1, name: 'Bienvenue' })).toBeInTheDocument();
  });

  it('does not offer the demo of Klasso to its families', () => {
    showInSchool(LoginPage);

    expect(screen.queryByRole('region', { name: 'Comptes de démonstration' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Demander une démo' })).toBeNull();
  });

  it('lets out somebody whose account is in another school', () => {
    showInSchool(LoginPage);

    expect(link('Chercher mon compte dans un autre établissement')).toHaveAttribute(
      'href',
      '/login',
    );
  });
});

describe('a password forgotten in a school', () => {
  it('is asked for in this school, and leads back to its sign-in', async () => {
    showInSchool(LoginPage);
    expect(link('Mot de passe oublié ?')).toHaveAttribute('href', '/t/oliviers/forgot-password');
    cleanup();

    answers(204);
    showInSchool(ForgotPasswordPage);
    fill('E-mail', 'lina@ecole.example');
    await click('Envoyer le lien');

    await screen.findByRole('heading', { name: 'E-mail envoyé' });
    expect(sent()).toEqual({ email: 'lina@ecole.example', tenantSlug: 'oliviers' });
    expect(link('Retour à la connexion')).toHaveAttribute('href', '/t/oliviers/login');
  });

  it('is changed, then used to sign in to the same school', async () => {
    answers(204);
    showInSchool(ResetPasswordPage, 'token=0123456789abcdefghij');
    fill('Nouveau mot de passe', PASSWORD);
    fill('Confirmez le mot de passe', PASSWORD);

    await click('Enregistrer le mot de passe');

    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith('/t/oliviers/login?message=password-changed'),
    );
  });
});
