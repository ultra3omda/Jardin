/**
 * Life of a session: the access token dies after 15 minutes, the refresh token
 * is rotated by each renewal. These tests run the real client, session module
 * and stores against a fake API.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { ApiError, fetchApi } from '@/lib/api/client';
import { queryClient } from '@/lib/query-client';
import { useTenantStore } from '@/lib/tenant/store';
import {
  empty,
  fakeAccessToken,
  installFakeApi,
  json,
  networkDown,
  type ApiCall,
} from '@/lib/test-utils/fake-api';
import { resetSecureStore } from '@/lib/test-utils/memory-secure-store';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';
import { getRefreshToken, saveRefreshToken } from '../secure-storage';
import { endSession, openSession, renewSession, restoreSession } from '../session';
import { useAuthStore } from '../store';

const OLD = sessionOf(TEACHER, 'old');
const NEW = sessionOf(TEACHER, 'new');

/** Accepts only the given access token, like the API once the previous one has expired. */
function onlyWith(accessToken: string, body: unknown = { ok: true }) {
  return (call: ApiCall) =>
    call.authorization === `Bearer ${accessToken}`
      ? json(200, body)
      : json(401, { message: 'Unauthorized' });
}

async function errorOf(call: Promise<unknown>): Promise<ApiError> {
  const error = await call.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

beforeEach(async () => {
  resetSecureStore();
  await openSession(OLD);
});

afterEach(async () => {
  installFakeApi({ 'POST /api/auth/logout': () => empty(204) });
  await endSession(null);
  jest.restoreAllMocks();
});

describe('an API call after the access token has expired', () => {
  it('renews the session once for parallel calls, then replays each of them', async () => {
    const api = installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /api/classes': onlyWith(NEW.accessToken, ['CP']),
      'POST /api/homework': onlyWith(NEW.accessToken, { id: 'hw-1' }),
    });

    const [classes, homework] = await Promise.all([
      fetchApi('/api/classes'),
      fetchApi('/api/homework', { method: 'POST', body: JSON.stringify({ title: 'Lecture' }) }),
    ]);

    expect(classes).toEqual(['CP']);
    expect(homework).toEqual({ id: 'hw-1' });
    expect(api.callsTo('POST /api/auth/refresh').map((call) => call.body)).toEqual([
      { refreshToken: OLD.refreshToken },
    ]);
    expect(api.callsTo('POST /api/homework')[1]?.body).toEqual({ title: 'Lecture' });
    expect(await getRefreshToken()).toBe(NEW.refreshToken);
    expect(useAuthStore.getState().accessToken).toBe(NEW.accessToken);
  });

  it('replays without renewing again when another call has already renewed', async () => {
    let answerSlowCall = (_: Response) => undefined as void;
    const api = installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /fast': onlyWith(NEW.accessToken),
      'GET /slow': (call, nth) =>
        nth === 1
          ? new Promise<Response>((resolve) => (answerSlowCall = resolve))
          : onlyWith(NEW.accessToken)(call),
    });

    const slow = fetchApi('/slow');
    await fetchApi('/fast');
    answerSlowCall(json(401, { message: 'Unauthorized' }));

    await expect(slow).resolves.toEqual({ ok: true });
    expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(1);
  });

  it('renews before sending when the token is known to be expired', async () => {
    const api = installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /api/classes': onlyWith(NEW.accessToken),
    });
    const sixteenMinutesLater = Date.now() + 16 * 60 * 1000;
    jest.spyOn(Date, 'now').mockReturnValue(sixteenMinutesLater);

    await fetchApi('/api/classes');

    expect(api.callsTo('GET /api/classes')).toHaveLength(1);
  });

  it('does not loop when the replayed call is refused as well', async () => {
    const api = installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /api/classes': () => json(401, { message: 'Unauthorized' }),
    });

    const error = await errorOf(fetchApi('/api/classes'));

    expect(error.status).toBe(401);
    expect(api.callsTo('GET /api/classes')).toHaveLength(2);
    expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(1);
  });

  it('never replays a call under another account', async () => {
    let answer = (_: Response) => undefined as void;
    const api = installFakeApi({
      'POST /api/auth/logout': () => empty(204),
      'POST /api/attendance': () => new Promise<Response>((resolve) => (answer = resolve)),
    });

    const call = fetchApi('/api/attendance', { method: 'POST' });
    await openSession(sessionOf(PARENT, 'parent'));
    answer(json(401, { message: 'Unauthorized' }));

    expect((await errorOf(call)).status).toBe(401);
    expect(api.callsTo('POST /api/attendance')).toHaveLength(1);
    expect(useAuthStore.getState().user?.id).toBe(PARENT.id);
  });

  it('keeps the session when the 401 only says that the typed password is wrong', async () => {
    const api = installFakeApi({
      'POST /api/users/me/password': () =>
        json(401, { code: 'CURRENT_PASSWORD_INVALID', message: 'Mot de passe actuel incorrect' }),
    });

    const error = await errorOf(fetchApi('/api/users/me/password', { method: 'POST' }));

    expect(error.code).toBe('CURRENT_PASSWORD_INVALID');
    expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(0);
    expect(useAuthStore.getState().user?.id).toBe(TEACHER.id);
  });
});

describe('when the API refuses to renew', () => {
  it('ends the session once and wipes what belonged to it', async () => {
    const api = installFakeApi({
      'POST /api/auth/refresh': () => json(401, { message: 'Refresh token expired' }),
      'GET /api/classes': onlyWith(NEW.accessToken),
      'GET /api/students': onlyWith(NEW.accessToken),
    });
    queryClient.setQueryData(['students'], [{ firstName: 'Yasmine' }]);

    const [first, second] = await Promise.all([
      errorOf(fetchApi('/api/classes')),
      errorOf(fetchApi('/api/students')),
    ]);

    expect([first.status, second.status]).toEqual([401, 401]);
    expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(1);
    expect(useAuthStore.getState()).toMatchObject({
      user: null,
      accessToken: null,
      endReason: 'expired',
    });
    expect(useTenantStore.getState().slug).toBeNull();
    expect(queryClient.getQueryData(['students'])).toBeUndefined();
    expect(await getRefreshToken()).toBeNull();
  });

  it('tries again with the token another browser tab has just stored', async () => {
    const api = installFakeApi({
      'POST /api/auth/refresh': async (call) => {
        const { refreshToken } = call.body as { refreshToken: string };
        if (refreshToken === 'refresh-token-other-tab') return json(200, NEW);
        await saveRefreshToken('refresh-token-other-tab');
        return json(401, { message: 'Refresh token reuse detected' });
      },
    });

    await expect(renewSession()).resolves.toMatchObject({ status: 'renewed' });
    expect(api.callsTo('POST /api/auth/refresh')).toHaveLength(2);
    expect(useAuthStore.getState().user?.id).toBe(TEACHER.id);
  });
});

describe('when the API cannot be reached to renew', () => {
  it.each([
    ['the network is down', networkDown],
    ['the API restarts', () => json(503, { message: 'Service Unavailable' })],
    ['there are too many attempts', () => json(429, { message: 'Too Many Requests' })],
  ])('keeps the session if %s', async (_, answer) => {
    installFakeApi({
      'POST /api/auth/refresh': answer,
      'GET /api/classes': onlyWith(NEW.accessToken),
    });

    const error = await errorOf(fetchApi('/api/classes'));

    expect(error.status).not.toBe(401);
    expect(error.message).toContain('réessayez');
    expect(useAuthStore.getState().user?.id).toBe(TEACHER.id);
    expect(await getRefreshToken()).toBe(OLD.refreshToken);
  });
});

describe('a renewal still in flight when the session is closed', () => {
  it('does not bring the session back, and revokes the token it received', async () => {
    let answer = (_: Response) => undefined as void;
    const api = installFakeApi({
      'POST /api/auth/refresh': () => new Promise<Response>((resolve) => (answer = resolve)),
      'POST /api/auth/logout': () => empty(204),
    });

    const renewal = renewSession();
    await new Promise((resolve) => setImmediate(resolve));
    await endSession('logout');
    answer(json(200, NEW));

    await expect(renewal).resolves.toMatchObject({ status: 'ended' });
    expect(useAuthStore.getState()).toMatchObject({ user: null, endReason: 'logout' });
    expect(await getRefreshToken()).toBeNull();
    expect(api.callsTo('POST /api/auth/logout').map((call) => call.body)).toEqual([
      { refreshToken: NEW.refreshToken },
    ]);
  });
});

describe('restoring the session when the app starts', () => {
  /** What a cold start looks like: a token in the secure store, nothing in memory. */
  async function coldStart(storedToken: string | null): Promise<void> {
    await endSession(null);
    if (storedToken) await saveRefreshToken(storedToken);
    useAuthStore.setState({ isHydrated: false });
  }

  it('opens the app with the stored token', async () => {
    await coldStart('refresh-token-stored');
    installFakeApi({ 'POST /api/auth/refresh': () => json(200, NEW) });

    await restoreSession();

    expect(useAuthStore.getState()).toMatchObject({
      isHydrated: true,
      isUnreachable: false,
      user: { id: TEACHER.id },
    });
  });

  it('asks to log in, without calling the API, when nothing is stored', async () => {
    await coldStart(null);
    const api = installFakeApi({});

    await restoreSession();

    expect(useAuthStore.getState()).toMatchObject({ isHydrated: true, user: null });
    expect(api.calls).toHaveLength(0);
  });

  it('asks to log in when the stored token is refused', async () => {
    await coldStart('refresh-token-revoked');
    installFakeApi({ 'POST /api/auth/refresh': () => json(401, { message: 'Expired' }) });

    await restoreSession();

    expect(useAuthStore.getState()).toMatchObject({ isHydrated: true, user: null });
    expect(await getRefreshToken()).toBeNull();
  });

  it('gets through a short API restart by itself', async () => {
    await coldStart('refresh-token-stored');
    installFakeApi({
      'POST /api/auth/refresh': (_, nth) => (nth === 1 ? json(502, {}) : json(200, NEW)),
    });

    await restoreSession([0, 5]);

    expect(useAuthStore.getState().user?.id).toBe(TEACHER.id);
  });

  it('keeps the stored token and says it is offline when the API stays out of reach', async () => {
    await coldStart('refresh-token-stored');
    installFakeApi({ 'POST /api/auth/refresh': networkDown });

    await restoreSession([0, 5]);

    expect(useAuthStore.getState()).toMatchObject({ isUnreachable: true, user: null });
    expect(await getRefreshToken()).toBe('refresh-token-stored');

    installFakeApi({ 'POST /api/auth/refresh': () => json(200, NEW) });
    await restoreSession([0]);

    expect(useAuthStore.getState()).toMatchObject({
      isUnreachable: false,
      user: { id: TEACHER.id },
    });
  });
});

describe('opening another session', () => {
  it('drops the data cached for the previous account', async () => {
    queryClient.setQueryData(['students'], [{ firstName: 'Yasmine' }]);

    await openSession(sessionOf(PARENT, 'parent'));

    expect(queryClient.getQueryData(['students'])).toBeUndefined();
    expect(useAuthStore.getState().accessToken).toBe(fakeAccessToken(PARENT.id, 'parent'));
    expect(await getRefreshToken()).toBe('refresh-token-parent');
  });
});
