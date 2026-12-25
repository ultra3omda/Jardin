import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { browserTab } from '@/lib/api/__tests__/fake-school-api';
import { fakeApi, jsonAnswer, sessionOf } from '@/lib/auth/__tests__/fake-api';
import { hardNavigate } from '@/lib/auth/navigation';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useUnsavedWork } from '@/lib/ui/unsaved-work';
import fr from '@/messages/fr/index';

import ProfilePage from './page';

vi.mock('@/lib/auth/navigation', () => ({ hardNavigate: vi.fn() }));
vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const DELETE = '/api/users/me/delete';
const PASSWORD = '/api/users/me/password';
const PREFERENCES = { pushEnabled: true, emailNotificationsEnabled: true, pushRegistered: false };

let api: ReturnType<typeof fakeApi>;
let refusals: Record<string, Response>;

const DEVICES = [
  {
    id: 'phone',
    userAgent: 'Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0.0.0 Mobile Safari/537.36',
    ip: '196.203.1.2',
    createdAt: '2026-12-01T08:00:00.000Z',
    expiresAt: '2026-12-31T08:00:00.000Z',
  },
  {
    id: 'office',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36',
    ip: '196.203.1.3',
    createdAt: '2026-12-02T08:00:00.000Z',
    expiresAt: '2027-01-01T08:00:00.000Z',
  },
];
let connected: typeof DEVICES;

const press = (name: string, within_ = screen as Pick<typeof screen, 'getByRole'>) =>
  userEvent.click(within_.getByRole('button', { name }));

beforeEach(() => {
  window.history.replaceState(null, '', '/fr/profile');
  vi.mocked(hardNavigate).mockReset();
  refusals = {};
  connected = DEVICES;
  api = fakeApi();
  api.answer = async ({ path }) => {
    if (refusals[path]) return refusals[path];
    if (path.endsWith('/sessions')) return jsonAnswer(200, connected);
    if (path.includes('/sessions/')) {
      connected = connected.filter(({ id }) => !path.endsWith(`/${id}`));
      return new Response(null, { status: 204 });
    }
    if (path.endsWith('/preferences')) return jsonAnswer(200, PREFERENCES);
    return new Response(null, { status: 204 });
  };
  useAuthStore.getState().setSession(sessionOf('token'));
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <ProfilePage />
    </NextIntlClientProvider>,
    { wrapper: browserTab() },
  );
});

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
  vi.unstubAllGlobals();
});

describe('the devices that are signed in', () => {
  const devices = async () =>
    within(await screen.findByRole('list', { name: 'Appareils connectés' }));

  it('are told apart by a name people understand', async () => {
    const list = await devices();
    expect(list.getByText('Chrome sur Android')).toBeInTheDocument();
    expect(list.getByText('Chrome sur Windows')).toBeInTheDocument();
    expect(screen.queryByText(/Mozilla/)).toBeNull();
  });

  it('can be signed out one by one', async () => {
    await press('Déconnecter Chrome sur Android', await devices());

    expect(await screen.findByText('Chrome sur Windows')).toBeInTheDocument();
    expect(screen.queryByText('Chrome sur Android')).toBeNull();
    expect(api.to('/api/users/me/sessions/phone')).toHaveLength(1);
  });

  it('stay in the list, with the reason, when the server refuses', async () => {
    refusals['/api/users/me/sessions/phone'] = jsonAnswer(503);
    await press('Déconnecter Chrome sur Android', await devices());

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Chrome sur Android')).toBeInTheDocument();
  });
});

describe('deleting one’s own account', () => {
  async function confirmWith(password: string) {
    await press('Supprimer mon compte');
    const dialog = within(screen.getByRole('dialog', { name: 'Supprimer votre compte ?' }));
    await userEvent.type(dialog.getByLabelText('Votre mot de passe actuel'), password);
    await press('Supprimer mon compte', dialog);
    return dialog;
  }

  it('takes the password, then signs out and says it is done', async () => {
    await confirmWith('Secret-123');

    expect(api.to(DELETE)).toEqual([
      {
        method: 'POST',
        path: DELETE,
        token: 'token',
        body: JSON.stringify({ currentPassword: 'Secret-123' }),
      },
    ]);
    await vi.waitFor(() =>
      expect(hardNavigate).toHaveBeenCalledWith('/fr/login?message=account-deleted'),
    );
    expect(useAuthStore.getState().user).toBeNull();
  });

  it.each([
    [401, 'CURRENT_PASSWORD_INVALID'],
    [409, 'LAST_ADMIN'],
  ] as const)('stays open and says why when refused with %s %s', async (status, code) => {
    refusals[DELETE] = jsonAnswer(status, { code });

    const dialog = await confirmWith('Secret-123');

    expect(await dialog.findByRole('alert')).toHaveTextContent(fr.errors.codes[code]);
    expect(hardNavigate).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).not.toBeNull();
  });

  it('asks for the password when it is left empty, and sends nothing', async () => {
    await press('Supprimer mon compte');
    const dialog = within(screen.getByRole('dialog', { name: 'Supprimer votre compte ?' }));
    await press('Supprimer mon compte', dialog);

    expect(dialog.getByRole('alert')).toHaveTextContent('Ce champ est obligatoire.');
    expect(api.to(DELETE)).toEqual([]);
  });

  it('forgets the password typed when it is cancelled', async () => {
    await press('Supprimer mon compte');
    await userEvent.type(screen.getByLabelText('Votre mot de passe actuel'), 'Secret-123');
    await press('Annuler');
    expect(api.to(DELETE)).toEqual([]);

    await press('Supprimer mon compte');

    expect(screen.getByLabelText('Votre mot de passe actuel')).toHaveValue('');
  });
});

describe('choosing a new password', () => {
  async function change(): Promise<void> {
    await userEvent.type(screen.getByLabelText('Mot de passe actuel'), 'Secret-123');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'Longer-Secret-456');
    await userEvent.type(screen.getByLabelText('Confirmez le mot de passe'), 'Longer-Secret-456');
    await press('Changer le mot de passe');
  }

  it('signs out at once: the server has closed every session', async () => {
    await change();

    await vi.waitFor(() =>
      expect(hardNavigate).toHaveBeenCalledWith('/fr/login?message=password-changed'),
    );
    expect(api.to(PASSWORD)).toHaveLength(1);
    expect(useAuthStore.getState().user).toBeNull();
    // Nothing left to lose: the browser would ask before it opens the page to sign in.
    expect(useUnsavedWork.getState().holders.size).toBe(0);
  });

  it('says what is wrong with it, and sends nothing', async () => {
    const field = (name: string) => screen.getByLabelText(name);
    await userEvent.type(field('Nouveau mot de passe'), 'court');
    await userEvent.type(field('Confirmez le mot de passe'), 'autre');
    await press('Changer le mot de passe');

    await vi.waitFor(() =>
      expect(field('Mot de passe actuel')).toHaveAccessibleDescription('Ce champ est obligatoire.'),
    );
    expect(field('Nouveau mot de passe')).toHaveAccessibleDescription(
      /Écrivez au moins 12 caractères\.$/,
    );
    expect(api.to(PASSWORD)).toEqual([]);
  });

  it('says when the two passwords are not the same', async () => {
    await userEvent.type(screen.getByLabelText('Mot de passe actuel'), 'Secret-123');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'Longer-Secret-456');
    await userEvent.type(screen.getByLabelText('Confirmez le mot de passe'), 'Longer-Secret-45');
    await press('Changer le mot de passe');

    await vi.waitFor(() =>
      expect(screen.getByLabelText('Confirmez le mot de passe')).toHaveAccessibleDescription(
        'Les deux mots de passe sont différents.',
      ),
    );
    expect(api.to(PASSWORD)).toEqual([]);
  });

  it('stays on the page when the current one is wrong', async () => {
    refusals[PASSWORD] = jsonAnswer(401, { code: 'CURRENT_PASSWORD_INVALID' });

    await change();

    expect(await screen.findByText(fr.errors.codes.CURRENT_PASSWORD_INVALID)).toBeInTheDocument();
    expect(hardNavigate).not.toHaveBeenCalled();
  });
});
