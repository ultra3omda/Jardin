import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import fr from '@/messages/fr.json';

import TenantLoginPage from '../t/[slug]/login/page';
import LoginPage from './page';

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

const fetchMock = vi.fn<typeof fetch>();

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

async function signIn(Page = LoginPage) {
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <Page />
    </NextIntlClientProvider>,
  );
  await userEvent.type(screen.getByLabelText('Email'), 'direction@ecole.example');
  await userEvent.type(screen.getByLabelText('Mot de passe'), 'Secret-123');
  await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
}

beforeEach(() => {
  query = '';
  push.mockReset();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
  vi.unstubAllGlobals();
});

describe('after signing in', () => {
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
  ])('opens %s', async (_, search, path) => {
    query = search;
    fetchMock.mockResolvedValue(answer(200, session));

    await signIn();

    expect(push).toHaveBeenCalledWith(path);
  });

  it('does the same from the login page of a school', async () => {
    query = 'next=/fr/messages';
    fetchMock.mockResolvedValue(answer(200, session));

    await signIn(TenantLoginPage);

    expect(push).toHaveBeenCalledWith('/messages');
  });
});
