/**
 * What a person sees when a page of the app is opened directly: a reload in the
 * browser, a link, or the app reopened by the phone.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { act } from 'react';
import { ActivityIndicator, StyleSheet, Text, type ViewStyle } from 'react-native';
import { semantic } from '@klasso/ui-mobile';
import { getRefreshToken, saveRefreshToken, saveWelcomeSeen } from '@/lib/auth/secure-storage';
import { endSession, openSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/store';
import type { AuthSessionResponse } from '@/lib/auth/types';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { empty, installFakeApi, json, networkDown } from '@/lib/test-utils/fake-api';
import { resetSecureStore } from '@/lib/test-utils/memory-secure-store';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { SCHOOL, TEACHER, sessionOf } from '@/lib/test-utils/sessions';
import { SessionGate } from '../session-gate';

const SESSION = sessionOf(TEACHER, 'current');
const NEW_SCHOOL: AuthSessionResponse = {
  ...sessionOf({ ...TEACHER, id: 'user-director', role: 'SCHOOL_ADMIN' }, 'director'),
  tenant: { ...SCHOOL, status: 'PENDING_ONBOARDING', onboardingCompleted: false },
};

const PAGE = (
  <SessionGate allow="ready">
    <Text>Contenu de la page</Text>
  </SessionGate>
);

let screen: Screen;

/** What a reload leaves: a token on the device (or not), nothing in memory. */
async function reload(storedToken: string | null, pathname = '/dashboard'): Promise<void> {
  await endSession(null);
  if (storedToken) await saveRefreshToken(storedToken);
  useAuthStore.setState({ isHydrated: false });
  visit(pathname);
}

beforeEach(resetSecureStore);

afterEach(() => {
  jest.useRealTimers();
});

describe('opening a page of the app directly', () => {
  it('restores the stored session, then shows the page', async () => {
    await reload('refresh-token-stored', '/messages/abc');
    let answer = (_: Response) => undefined as void;
    installFakeApi({
      'POST /api/auth/refresh': () => new Promise<Response>((resolve) => (answer = resolve)),
    });

    screen = await render(PAGE);
    expect(screen.shows('Contenu de la page')).toBe(false);

    answer(json(200, SESSION));
    await screen.settle();

    expect(screen.shows('Contenu de la page')).toBe(true);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('shares one renewal between the start page and the app layout', async () => {
    await reload('refresh-token-stored');
    const api = installFakeApi({ 'POST /api/auth/refresh': () => json(200, SESSION) });

    screen = await render(
      <>
        <SessionGate />
        {PAGE}
      </>,
    );

    expect(api.calls).toHaveLength(1);
  });

  it('goes to the login without a session, and remembers the page', async () => {
    await reload(null, '/messages/abc');
    installFakeApi({});

    screen = await render(PAGE);

    expect(screen.shows('Contenu de la page')).toBe(false);
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/(auth)/login',
      params: { next: '/messages/abc' },
    });
  });

  it('sends a director who has not set up the school to the set-up screen', async () => {
    await reload('refresh-token-stored');
    installFakeApi({ 'POST /api/auth/refresh': () => json(200, NEW_SCHOOL) });

    screen = await render(PAGE);

    expect(screen.shows('Contenu de la page')).toBe(false);
    expect(router.replace).toHaveBeenCalledWith('/(onboarding)/setup');
  });

  it('sends everyone else from the set-up screen to the app', async () => {
    await reload('refresh-token-stored');
    installFakeApi({ 'POST /api/auth/refresh': () => json(200, SESSION) });

    screen = await render(<SessionGate allow="onboarding">{null}</SessionGate>);

    expect(router.replace).toHaveBeenCalledWith('/(app)/dashboard');
  });
});

describe('waiting for the session to open', () => {
  const wheels = () => screen.root.findAll(({ type }) => type === ActivityIndicator);
  /** The server answers at last: the one renewal that every page shares has to end. */
  let answer = (_: Response) => undefined as void;

  async function openSlowly(): Promise<void> {
    useFakeClock();
    await reload('refresh-token-stored');
    installFakeApi({
      'POST /api/auth/refresh': () => new Promise<Response>((resolve) => (answer = resolve)),
    });
    screen = await render(PAGE);
  }

  afterEach(async () => {
    answer(json(200, SESSION));
    await screen.settle();
  });

  it('shows the logo on the paper of the launch screen, and nothing that turns at first', async () => {
    await openSlowly();

    const [page] = screen.root.findAll(({ type }) => (type as unknown) === 'View');
    expect(StyleSheet.flatten(page!.props.style as ViewStyle).backgroundColor).toBe(semantic.page);
    expect(screen.allByRole('image', 'Ouverture de Klasso')).toHaveLength(1);
    await screen.wait(900);
    expect(wheels()).toHaveLength(0);
    expect(screen.shows('Contenu de la page')).toBe(false);
  });

  it('turns once a second has passed, then says what it is waiting for', async () => {
    await openSlowly();

    await screen.wait(1_100);
    expect(wheels()).toHaveLength(1);
    expect(screen.shows('Votre réseau semble lent')).toBe(false);

    await screen.wait(3_000);
    expect(screen.shows('Votre réseau semble lent')).toBe(true);
  });
});

describe('opening the app, signed out', () => {
  async function open(): Promise<void> {
    installFakeApi({});
    visit('/');
    screen = await render(<SessionGate />);
  }

  it('shows the first steps the first time on a phone', async () => {
    await reload(null);

    await open();

    expect(router.replace).toHaveBeenCalledWith('/(auth)/welcome');
  });

  it('goes straight to the login every other time', async () => {
    await reload(null);
    await saveWelcomeSeen();

    await open();

    expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
    expect(router.replace).not.toHaveBeenCalledWith('/(auth)/welcome');
  });

  it('does not show them to somebody who has just signed out', async () => {
    await openSession(SESSION);
    await endSession('logout');
    useAuthStore.setState({ isHydrated: true });

    await open();

    expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
    expect(router.replace).not.toHaveBeenCalledWith('/(auth)/welcome');
  });
});

describe('opening the app without network', () => {
  const ALL_ATTEMPTS_MS = 6_000;

  async function openOffline(): Promise<Screen> {
    useFakeClock();
    await reload('refresh-token-stored');
    installFakeApi({ 'POST /api/auth/refresh': networkDown });
    const offline = await render(PAGE);
    await act(() => jest.advanceTimersByTimeAsync(ALL_ATTEMPTS_MS));
    return offline;
  }

  it('says so instead of showing a login form, and keeps the session', async () => {
    screen = await openOffline();

    expect(screen.shows('Hors connexion')).toBe(true);
    expect(router.replace).not.toHaveBeenCalled();
    expect(await getRefreshToken()).toBe('refresh-token-stored');
  });

  it('opens the app once the network is back and the person tries again', async () => {
    screen = await openOffline();
    installFakeApi({ 'POST /api/auth/refresh': () => json(200, SESSION) });

    await screen.press('Réessayer');

    expect(screen.shows('Contenu de la page')).toBe(true);
  });

  it('lets the person log out', async () => {
    screen = await openOffline();
    installFakeApi({ 'POST /api/auth/logout': () => empty(204) });

    await screen.press('Se déconnecter');

    expect(await getRefreshToken()).toBeNull();
    expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
  });
});

describe('losing the session while a page is open', () => {
  it('returns to that page after an expiry, but not after a logout', async () => {
    await openSession(SESSION);
    visit('/classes');
    screen = await render(PAGE);
    expect(screen.shows('Contenu de la page')).toBe(true);

    await act(() => endSession('expired'));
    expect(router.replace).toHaveBeenLastCalledWith({
      pathname: '/(auth)/login',
      params: { next: '/classes' },
    });

    await act(() => openSession(SESSION));
    await act(() => endSession('logout'));
    expect(router.replace).toHaveBeenLastCalledWith('/(auth)/login');
  });
});
