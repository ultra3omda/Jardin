import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, apiBlob, apiGet, apiPost, apiUpload, coverDirectRequests } from '@/lib/api/http';
import { queryClient } from '@/lib/api/query-client';

import { hardNavigate } from '../navigation';
import { endSession, renewSession } from '../session';
import { isSignOutPending } from '../pending-sign-out';
import { useAuthStore } from '../use-auth-store';
import { fakeApi, jsonAnswer, noNetwork, sessionOf } from './fake-api';

vi.mock('../navigation', () => ({ hardNavigate: vi.fn() }));

const auth = () => useAuthStore.getState();

beforeEach(() => {
  window.history.replaceState(null, '', '/fr/students?page=2');
  vi.mocked(hardNavigate).mockReset();
  auth().setSession(sessionOf('expired'));
});

afterEach(() => {
  auth().clear();
  queryClient.clear();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('a request sent with an expired token', () => {
  it('is sent again, unchanged, with a new token', async () => {
    const api = fakeApi();

    await expect(apiPost('/api/students', 'expired', { name: 'Lina' })).resolves.toEqual({
      ok: true,
    });

    expect(api.to('/api/students')).toEqual([
      { method: 'POST', path: '/api/students', token: 'expired', body: '{"name":"Lina"}' },
      { method: 'POST', path: '/api/students', token: 'fresh', body: '{"name":"Lina"}' },
    ]);
  });

  it('shares one renewal with the other requests of the page', async () => {
    const api = fakeApi();
    const paths = ['/api/a', '/api/b', '/api/c', '/api/d', '/api/e'];

    const answers = await Promise.all(paths.map((path) => apiGet(path, 'expired')));

    expect(answers).toEqual(paths.map(() => ({ ok: true })));
    expect(api.to('/api/auth/refresh')).toHaveLength(1);
  });

  it('is also sent again when it carries or brings back a file', async () => {
    const api = fakeApi();
    const form = new FormData();
    form.set('file', new Blob(['a;b']), 'eleves.csv');

    await apiUpload('/api/imports/students', 'expired', form);
    auth().clear();
    auth().setSession(sessionOf('expired'));
    await apiBlob('/api/bulletins/1/pdf', 'expired');

    expect(api.to('/api/imports/students').map(({ token }) => token)).toEqual(['expired', 'fresh']);
    expect(api.to('/api/bulletins/1/pdf').map(({ token }) => token)).toEqual(['expired', 'fresh']);
  });

  it('does not renew again what another request has just renewed', async () => {
    const api = fakeApi();
    let refuse = (): void => undefined;
    const slow = new Promise<void>((resolve) => (refuse = resolve));
    const answer = api.answer;
    api.answer = async (call) => {
      if (call.path === '/api/slow' && call.token === 'expired') await slow;
      return answer(call);
    };

    const late = apiGet('/api/slow', 'expired');
    await apiGet('/api/quick', 'expired');
    refuse();

    await expect(late).resolves.toEqual({ ok: true });
    expect(api.to('/api/auth/refresh')).toHaveLength(1);
  });

  it('is given up when the new token is refused too', async () => {
    const api = fakeApi({ valid: 'none' });

    await expect(apiGet('/api/x', 'expired')).rejects.toMatchObject({ status: 401 });

    expect(api.to('/api/x')).toHaveLength(2);
    expect(api.to('/api/auth/refresh')).toHaveLength(1);
    expect(auth().user).not.toBeNull();
  });
});

describe('a renewal', () => {
  it('goes on when the page is left, or the browser would miss the next cookie', async () => {
    fakeApi();

    await renewSession();

    expect(vi.mocked(fetch).mock.lastCall?.[1]).toMatchObject({ keepalive: true });
  });
});

describe('after a renewal', () => {
  it('requests carry the new token whatever token the page passes', async () => {
    const api = fakeApi();
    await renewSession();

    await apiGet('/api/x', 'expired');

    expect(api.to('/api/x').map(({ token }) => token)).toEqual(['fresh']);
  });

  it('pages keep the token they know, so that they do not reload and lose input', async () => {
    fakeApi();

    await renewSession();

    expect(auth().accessToken).toBe('expired');
    expect(auth().currentToken).toBe('fresh');
  });
});

describe('a 401 that is not about the token', () => {
  it('goes straight to the screen, such as a wrong current password', async () => {
    const api = fakeApi();
    api.answer = async () => jsonAnswer(401, { code: 'CURRENT_PASSWORD_INVALID' });

    await expect(apiPost('/api/users/me/password', 'expired', {})).rejects.toMatchObject({
      code: 'CURRENT_PASSWORD_INVALID',
    });

    expect(api.calls).toHaveLength(1);
  });

  it('renews nothing when nobody is signed in', async () => {
    auth().clear();
    const api = fakeApi();

    await expect(apiGet('/api/x', 'left-over')).rejects.toMatchObject({ status: 401 });

    expect(api.calls).toHaveLength(1);
    expect(hardNavigate).not.toHaveBeenCalled();
  });
});

describe('a session that cannot be renewed for the moment', () => {
  it.each([
    ['the server is restarting', async () => jsonAnswer(502, { code: 'UPSTREAM_UNAVAILABLE' })],
    ['too many people renew at once', async () => jsonAnswer(429)],
    ['the network is down', noNetwork],
  ])('is kept when %s, and the request can be tried again', async (_, refresh) => {
    const api = fakeApi();
    const works = api.refresh;
    api.refresh = refresh;

    const error = await apiGet('/api/x', 'expired').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect([0, 429, 502]).toContain((error as ApiError).status);
    expect(auth().user?.id).toBe('director');
    expect(hardNavigate).not.toHaveBeenCalled();

    api.refresh = works;
    await expect(apiGet('/api/x', 'expired')).resolves.toEqual({ ok: true });
  });

  it('does not keep a request waiting for ever', async () => {
    vi.useFakeTimers();
    const api = fakeApi();
    let reply = (): void => undefined;
    api.refresh = () =>
      new Promise((resolve) => (reply = () => resolve(jsonAnswer(200, sessionOf('fresh')))));

    const request = apiGet('/api/x', 'expired').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(20_000);

    expect(await request).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });

    // The answer comes at last: the browser has taken the new cookie, so must we.
    reply();
    await vi.advanceTimersByTimeAsync(0);
    expect(auth().currentToken).toBe('fresh');
  });
});

describe('a session that the server refuses', () => {
  it.each([401, 403])('ends: the person signs in again and comes back (%i)', async (status) => {
    const api = fakeApi();
    api.refresh = async () => jsonAnswer(status, { code: 'SESSION_EXPIRED' });
    queryClient.setQueryData(['students'], ['Lina']);

    await expect(apiGet('/api/x', 'expired')).rejects.toMatchObject({
      status: 401,
      message: 'Votre session a expiré, reconnectez-vous.',
    });

    expect(auth()).toMatchObject({ accessToken: null, currentToken: null, user: null });
    expect(queryClient.getQueryData(['students'])).toBeUndefined();
    const login = new URL(vi.mocked(hardNavigate).mock.calls[0]![0], 'http://localhost');
    expect(login.pathname).toBe('/fr/login');
    expect(Object.fromEntries(login.searchParams)).toEqual({
      message: 'session-expired',
      next: '/students?page=2',
    });
    expect(api.to('/api/x')).toHaveLength(1);
  });

  it('is not called expired when there was none, as for a first visit', async () => {
    auth().clear();
    fakeApi().refresh = async () => jsonAnswer(401, { code: 'NO_SESSION' });

    await expect(renewSession()).rejects.toMatchObject({ status: 401 });

    expect(hardNavigate).toHaveBeenCalledWith(
      `/fr/login?next=${encodeURIComponent('/students?page=2')}`,
    );
  });
});

describe('a screen that still calls fetch itself', () => {
  const asPage = { headers: { Authorization: 'Bearer expired', 'X-Kept': 'yes' } };
  let undo = (): void => undefined;

  afterEach(() => undo());

  it('gets the current token, and one more try with a new one', async () => {
    const api = fakeApi();
    undo = coverDirectRequests();

    const first = await fetch('/api/attendance/bulk', { ...asPage, method: 'POST', body: '[1]' });
    const second = await fetch('/api/classes', asPage);

    expect(await first.json()).toEqual({ ok: true });
    expect(await second.json()).toEqual({ ok: true });
    expect(api.to('/api/attendance/bulk')).toEqual([
      { method: 'POST', path: '/api/attendance/bulk', token: 'expired', body: '[1]' },
      { method: 'POST', path: '/api/attendance/bulk', token: 'fresh', body: '[1]' },
    ]);
    expect(api.to('/api/classes').map(({ token }) => token)).toEqual(['fresh']);
    expect(api.to('/api/auth/refresh')).toHaveLength(1);
  });

  it('keeps its other headers', async () => {
    fakeApi();
    const received = vi.mocked(fetch);
    undo = coverDirectRequests();

    await fetch('/api/classes', asPage);

    const headers = new Headers(received.mock.lastCall?.[1]?.headers);
    expect(headers.get('x-kept')).toBe('yes');
  });

  it('is not touched when it sends a file to the storage or reads a public page', async () => {
    const api = fakeApi({ valid: 'none' });
    undo = coverDirectRequests();

    await fetch('https://storage.example/signed', { ...asPage, method: 'PUT' });
    await fetch('/api/public/demo-request');

    expect(api.calls.map(({ path }) => path)).toEqual([
      'https://storage.example/signed',
      '/api/public/demo-request',
    ]);
  });

  it('does not make the helpers renew twice', async () => {
    const api = fakeApi({ valid: 'none' });
    undo = coverDirectRequests();

    await expect(apiGet('/api/x', 'expired')).rejects.toMatchObject({ status: 401 });

    expect(api.to('/api/x')).toHaveLength(2);
    expect(api.to('/api/auth/refresh')).toHaveLength(1);
  });
});

describe('when another account has signed in from another tab', () => {
  it('sends nothing in its name and starts afresh', async () => {
    const api = fakeApi({ fresh: sessionOf('fresh', 'teacher') });
    queryClient.setQueryData(['students'], ['Lina']);

    await expect(apiPost('/api/students', 'expired', { name: 'Lina' })).rejects.toMatchObject({
      status: 401,
    });

    expect(api.to('/api/students').map(({ token }) => token)).toEqual(['expired']);
    expect(auth().user).toBeNull();
    expect(queryClient.getQueryData(['students'])).toBeUndefined();
    expect(hardNavigate).toHaveBeenCalledWith('/fr/dashboard');
  });
});

describe('endSession', () => {
  it('signs out on the server, forgets everything and says why', async () => {
    const api = fakeApi();
    queryClient.setQueryData(['students'], ['Lina']);

    await endSession('password-changed');

    expect(api.calls.map(({ path }) => path)).toEqual(['/api/auth/logout']);
    expect(auth()).toMatchObject({ accessToken: null, currentToken: null, user: null });
    expect(queryClient.getQueryData(['students'])).toBeUndefined();
    expect(hardNavigate).toHaveBeenCalledWith('/fr/login?message=password-changed');
  });

  it('waits for a renewal under way, whose answer would put the cookie back', async () => {
    const api = fakeApi();
    let reply = (): void => undefined;
    api.refresh = () =>
      new Promise((resolve) => (reply = () => resolve(jsonAnswer(200, sessionOf('fresh')))));

    const renewal = renewSession().catch(() => 'given up');
    const end = endSession();
    await Promise.resolve();
    expect(api.to('/api/auth/logout')).toHaveLength(0);
    reply();
    await end;

    expect(await renewal).toBe('given up');
    expect(api.to('/api/auth/logout')).toHaveLength(1);
    expect(auth().user).toBeNull();
    expect(hardNavigate).toHaveBeenCalledWith('/fr/login');
  });

  it('stays, and says why, when the server cannot be told: the cookie is still there', async () => {
    const api = fakeApi();
    const works = api.signOut;
    api.signOut = noNetwork;

    await endSession();

    expect(auth()).toMatchObject({ user: null, signOutFailure: { status: 0 } });
    expect(isSignOutPending()).toBe(true);
    expect(hardNavigate).not.toHaveBeenCalled();

    api.signOut = works;
    await endSession();

    expect(auth().signOutFailure).toBeNull();
    expect(isSignOutPending()).toBe(false);
    expect(hardNavigate).toHaveBeenCalledWith('/fr/login');
  });
});
