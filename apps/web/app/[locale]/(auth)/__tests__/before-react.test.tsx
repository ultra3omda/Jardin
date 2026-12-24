import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { ONLY_IN_BROWSER, receive } from '@/lib/test-utils/from-server';
import { inLocale } from '@/lib/test-utils/in-locale';

import ForgotPasswordPage from '../forgot-password/page';
import LoginPage from '../login/page';

// The server builds these pages once for everybody: it does not know what follows the address.
let isServer = false;
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => {
    if (isServer) throw new Error(ONLY_IN_BROWSER);
    return new URLSearchParams();
  },
}));

const server = vi.fn<typeof fetch>();

const PAGES: [what: string, Page: ComponentType, button: string, typed: Record<string, string>][] =
  [
    [
      'the sign-in',
      LoginPage,
      'Se connecter',
      { 'E-mail': 'lina@ecole.example', 'Mot de passe': 'Secret-123' },
    ],
    [
      'a forgotten password',
      ForgotPasswordPage,
      'Envoyer le lien',
      { 'E-mail': 'lina@ecole.example' },
    ],
  ];

function open(Page: ComponentType) {
  isServer = true;
  const page = receive(inLocale(<Page />, 'fr'));
  isServer = false;
  return page;
}

const button = (name: string) => screen.getByRole('button', { name });
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

beforeEach(() => {
  server.mockReset();
  vi.stubGlobal('fetch', server);
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  useAuthStore.getState().clear();
  vi.unstubAllGlobals();
});

describe('before React takes over the page', () => {
  it.each(PAGES)('the form of %s is there, and cannot be sent', (_, Page, name, typed) => {
    open(Page);

    // By itself, the browser would write what was typed in the address, password included.
    expect(button(name)).toBeDisabled();
    for (const label of Object.keys(typed)) expect(field(label)).toBeInTheDocument();
  });

  it.each(PAGES)('what is typed for %s is kept, then sent', async (_, Page, name, typed) => {
    server.mockResolvedValue(new Response(null, { status: 429 }));
    const { takeOver } = open(Page);
    for (const [label, text] of Object.entries(typed)) field(label).value = text;

    takeOver();

    expect(button(name)).toBeEnabled();
    for (const [label, text] of Object.entries(typed)) expect(field(label)).toHaveValue(text);
    await userEvent.click(button(name));
    const [, request] = server.mock.lastCall!;
    const sent = Object.values(JSON.parse(String(request?.body)) as Record<string, string>);
    expect(sent).toEqual(expect.arrayContaining(Object.values(typed)));
  });

  it('the demo accounts wait too, since pressing one would do nothing', () => {
    const { takeOver } = open(LoginPage);
    expect(button('Direction')).toBeDisabled();

    takeOver();

    expect(button('Direction')).toBeEnabled();
  });
});
