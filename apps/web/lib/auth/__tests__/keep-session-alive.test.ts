import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepSessionAlive } from '../keep-session-alive';
import { hardNavigate } from '../navigation';
import { endSession } from '../session';
import { useAuthStore } from '../use-auth-store';
import { fakeApi, jsonAnswer, noNetwork, sessionOf } from './fake-api';

vi.mock('../navigation', () => ({ hardNavigate: vi.fn() }));

const MINUTE = 60_000;
const auth = () => useAuthStore.getState();

/** A token as the API signs them; its dates come from the clock of the server. */
function tokenLasting(minutes: number, id = 'a', issuedAt = 1_000_000): string {
  const payload = { sub: id, iat: issuedAt, exp: issuedAt + minutes * 60 };
  return `header.${btoa(JSON.stringify(payload)).replace(/=+$/, '')}.signature`;
}

let stop = (): void => undefined;
const onFailure = vi.fn();

function openPage(): ReturnType<typeof fakeApi> {
  const api = fakeApi({ fresh: sessionOf(tokenLasting(15, 'fresh')) });
  stop = keepSessionAlive(onFailure);
  return api;
}

const renewals = (api: ReturnType<typeof fakeApi>) => api.to('/api/auth/refresh').length;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(hardNavigate).mockReset();
  onFailure.mockReset();
});

afterEach(() => {
  stop();
  auth().clear();
  window.localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a page of the back-office that stays open', () => {
  it('gets a new token a minute before the end of each one', async () => {
    auth().setSession(sessionOf(tokenLasting(15)));
    const api = openPage();

    await wait(13 * MINUTE);
    expect(renewals(api)).toBe(0);
    await wait(1.5 * MINUTE);
    expect(renewals(api)).toBe(1);
    expect(auth().currentToken).toBe(tokenLasting(15, 'fresh'));

    await wait(12 * MINUTE);
    expect(renewals(api)).toBe(1);
    await wait(3 * MINUTE);
    expect(renewals(api)).toBe(2);
  });

  it('does not renew without end when tokens are very short', async () => {
    auth().setSession(sessionOf(tokenLasting(1)));
    const api = openPage();

    await wait(30_000);

    expect(renewals(api)).toBe(0);
  });

  it('leaves the renewal to the requests when the token cannot be read', async () => {
    auth().setSession(sessionOf('not-a-jwt'));
    const api = openPage();

    await wait(60 * MINUTE);

    expect(renewals(api)).toBe(0);
  });

  it.each([
    ['the computer wakes up', () => document.dispatchEvent(new Event('visibilitychange'))],
    ['the network is back', () => window.dispatchEvent(new Event('online'))],
  ])('renews at once when %s after the end of the token', async (_, event) => {
    auth().setSession(sessionOf(tokenLasting(15)));
    const api = openPage();
    vi.setSystemTime(Date.now() + 8 * 60 * MINUTE);

    event();
    await wait(0);

    expect(renewals(api)).toBe(1);
  });

  it('tries again soon after a failure, while the server still takes the same cookie', async () => {
    auth().setSession(sessionOf(tokenLasting(15)));
    const api = openPage();
    const works = api.refresh;
    api.refresh = async () => jsonAnswer(502);
    await wait(14 * MINUTE);
    expect(renewals(api)).toBe(1);

    api.refresh = works;
    await wait(15_000);

    expect(renewals(api)).toBe(2);
    expect(auth().currentToken).toBe(tokenLasting(15, 'fresh'));
    expect(hardNavigate).not.toHaveBeenCalled();
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('leaves nothing running once closed', async () => {
    auth().setSession(sessionOf(tokenLasting(15)));
    const api = openPage();

    stop();
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));

    expect(vi.getTimerCount()).toBe(0);
    await wait(60 * MINUTE);
    expect(renewals(api)).toBe(0);
  });
});

describe('a page that has just loaded, without a token', () => {
  it('opens the session from the cookie', async () => {
    openPage();

    await wait(0);

    expect(auth().user?.id).toBe('director');
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('reports a server that does not answer, and tries again by itself', async () => {
    const api = fakeApi();
    const works = api.refresh;
    api.refresh = async () => jsonAnswer(502);
    stop = keepSessionAlive(onFailure);
    await wait(0);
    expect(onFailure).toHaveBeenCalledWith(expect.objectContaining({ status: 502 }));
    expect(auth().user).toBeNull();

    api.refresh = works;
    await wait(10_000);

    expect(auth().user?.id).toBe('director');
  });

  it('asks once, then leaves for the login page, when there is no session', async () => {
    const api = fakeApi();
    api.refresh = async () => jsonAnswer(401, { code: 'NO_SESSION' });
    stop = keepSessionAlive(onFailure);

    await wait(MINUTE);

    expect(renewals(api)).toBe(1);
    expect(hardNavigate).toHaveBeenCalledTimes(1);
  });
});

describe('after signing out', () => {
  it('never signs in again while the login page loads', async () => {
    const api = openPage();
    await wait(0);
    expect(renewals(api)).toBe(1);

    auth().clear();
    await wait(MINUTE);

    expect(renewals(api)).toBe(1);
  });

  it('looks for a session again when "back" shows the page as it was left', async () => {
    const api = openPage();
    await wait(0);
    auth().clear();

    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    await wait(0);

    expect(renewals(api)).toBe(2);
    expect(auth().user?.id).toBe('director');
  });
});

describe('signing out without a connection', () => {
  const signOuts = (api: ReturnType<typeof fakeApi>) => api.to('/api/auth/logout').length;

  /** The person signed out, the server never heard of it, and the tab was closed. */
  async function signOutOffline(): Promise<void> {
    fakeApi().signOut = noNetwork;
    await endSession();
  }

  it('is finished by the next page, which must not let the next person in', async () => {
    await signOutOffline();

    const api = openPage();
    await wait(MINUTE);

    expect([signOuts(api), renewals(api)]).toEqual([1, 0]);
    expect(auth().user).toBeNull();
    expect(hardNavigate).toHaveBeenCalledWith('/fr/login');
  });

  it('is finished by the page itself once the connection is back', async () => {
    auth().setSession(sessionOf(tokenLasting(15)));
    openPage();
    await signOutOffline();
    await wait(MINUTE);
    expect(hardNavigate).not.toHaveBeenCalled();
    const api = fakeApi();

    window.dispatchEvent(new Event('online'));
    await wait(0);

    expect([signOuts(api), renewals(api)]).toEqual([1, 0]);
    expect(hardNavigate).toHaveBeenCalledWith('/fr/login');
  });

  it('does not sign out whoever signs in afterwards', async () => {
    await signOutOffline();
    auth().setSession(sessionOf(tokenLasting(15), 'teacher'));

    const api = openPage();
    await wait(0);

    expect(signOuts(api)).toBe(0);
    expect(auth().user?.id).toBe('teacher');
  });
});

describe('signing out in another tab', () => {
  it('ends the session of this one, which shows the same school', async () => {
    auth().setSession(sessionOf(tokenLasting(15)));
    const api = openPage();
    const [key] = await notedBySigningOut();

    window.localStorage.setItem(key!, 'now');
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: 'now' }));
    await wait(0);

    expect(auth().user).toBeNull();
    expect(api.to('/api/auth/refresh')).toHaveLength(0);
    expect(hardNavigate).toHaveBeenCalledWith('/fr/login');
  });

  it('leaves alone the session opened there since, when a sleeping tab hears of it late', async () => {
    auth().setSession(sessionOf(tokenLasting(15)));
    const api = openPage();
    const [key] = await notedBySigningOut();
    const signedOutSoFar = api.to('/api/auth/logout').length;

    window.dispatchEvent(new StorageEvent('storage', { key, newValue: 'now' }));
    await wait(0);

    expect(api.to('/api/auth/logout')).toHaveLength(signedOutSoFar);
    expect(auth().user).toBeNull();
    const { pathname, search } = window.location;
    expect(hardNavigate).toHaveBeenCalledWith(pathname + search);
  });

  it('is not mistaken for anything else a page writes down', async () => {
    auth().setSession(sessionOf(tokenLasting(15)));
    openPage();
    const [key] = await notedBySigningOut();

    window.dispatchEvent(new StorageEvent('storage', { key: 'cookies-accepted', newValue: '1' }));
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: null }));
    await wait(0);

    expect(auth().user?.id).toBe('director');
  });

  /** What a sign-out leaves for the other tabs to read. */
  async function notedBySigningOut(): Promise<string[]> {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const session = sessionOf(tokenLasting(15));
    await endSession();
    vi.mocked(hardNavigate).mockReset();
    auth().setSession(session);
    return write.mock.calls.map(([key]) => key);
  }
});
