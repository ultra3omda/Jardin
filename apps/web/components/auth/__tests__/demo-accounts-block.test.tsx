import { readFileSync } from 'node:fs';

import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  latinWords,
  LOCALES,
  MESSAGES,
  renderInLocale,
} from '@/components/landing/__tests__/render-in-locale';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { DemoAccountsBlock } from '../demo-accounts-block';

const push = vi.fn();
vi.mock('@/i18n/routing', () => ({ useRouter: () => ({ push }) }));

const SESSION = {
  accessToken: 'token',
  user: { id: 'u1', role: 'PARENT' },
  tenant: { id: 't1', slug: 'demo-maternelle' },
};

const PRIMARY = 'École primaire';
const KINDERGARTEN = "Jardin d'enfants";
const ACCOUNTS = [
  [PRIMARY, 'Direction', 'admin-primary'],
  [PRIMARY, 'Enseignant', 'teacher-primary'],
  [PRIMARY, 'Parent', 'parent-primary'],
  [PRIMARY, 'Personnel', 'staff'],
  [KINDERGARTEN, 'Direction', 'admin-kindergarten'],
  [KINDERGARTEN, 'Animatrice', 'teacher-kindergarten'],
  [KINDERGARTEN, 'Parent', 'parent-kindergarten'],
  [KINDERGARTEN, 'Personnel', 'staff-kindergarten'],
];

const server = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const asked = () => server.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).persona);
const button = (name: string) => screen.getByRole('button', { name });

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

describe('the demo accounts of the login page', () => {
  it.each(LOCALES)('say first, in %s, that others write there and that it is erased', (locale) => {
    const { notice } = MESSAGES[locale].demo;
    renderInLocale(<DemoAccountsBlock />, locale);

    const [firstAccount] = screen.getAllByRole('button');
    const order = screen.getByText(notice).compareDocumentPosition(firstAccount);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('say it in the words that were agreed', () => {
    expect(MESSAGES.fr.demo.notice).toBe(
      "Données partagées, effacées chaque nuit : n'entrez aucune donnée réelle.",
    );
  });

  it('are named in Arabic for an Arabic reader', () => {
    const { container } = renderInLocale(<DemoAccountsBlock />, 'ar');
    expect(latinWords(container)).toEqual([]);
  });

  it.each(ACCOUNTS)('open "%s, %s" in one press', async (school, role, persona) => {
    server.mockResolvedValue(answer(200, SESSION));
    renderInLocale(<DemoAccountsBlock />, 'fr');

    await userEvent.click(screen.getByRole('tab', { name: school }));
    await userEvent.click(button(role));

    expect(asked()).toEqual([persona]);
    await waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard'));
    expect(useAuthStore.getState().accessToken).toBe(SESSION.accessToken);
  });

  it('are all those that the API knows', () => {
    const source = readFileSync('../api/src/demo-login/dto/demo-login.dto.ts', 'utf8');
    const [, list] = /DEMO_PERSONAS = \[([^\]]+)\]/.exec(source) ?? [];
    const known = Array.from(list.matchAll(/'([a-z-]+)'/g), ([, persona]) => persona);

    expect(ACCOUNTS.map(([, , persona]) => persona).sort()).toEqual(known.sort());
  });

  it('show one school at a time, the primary school first', async () => {
    renderInLocale(<DemoAccountsBlock />, 'fr');
    const shown = () =>
      within(screen.getByRole('tabpanel'))
        .getAllByRole('button')
        .map(({ textContent }) => textContent);

    expect(shown()).toEqual(['Direction', 'Enseignant', 'Parent', 'Personnel']);
    await userEvent.click(screen.getByRole('tab', { name: KINDERGARTEN }));
    expect(shown()).toEqual(['Direction', 'Animatrice', 'Parent', 'Personnel']);
  });

  it('open one at a time', async () => {
    server.mockReturnValue(new Promise(() => {}));
    renderInLocale(<DemoAccountsBlock />, 'fr');

    await userEvent.click(button('Parent'));

    expect(button('Direction')).toBeDisabled();
    expect(button('Parent')).toBeDisabled();
  });

  it('say why the demo does not open, and can be tried again', async () => {
    const { codes } = MESSAGES.es.errors;
    server.mockResolvedValue(answer(403, { code: 'DEMO_ACCOUNTS_DISABLED', message: 'Non.' }));
    renderInLocale(<DemoAccountsBlock />, 'es');

    await userEvent.click(button(MESSAGES.es.demo.roles.staff));

    expect(await screen.findByRole('alert')).toHaveTextContent(codes.DEMO_ACCOUNTS_DISABLED);
    expect(button(MESSAGES.es.demo.roles.staff)).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });
});
