import * as Sentry from '@sentry/nextjs';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { REFRESH_COOKIE_NAME } from '@/lib/auth/cookies';

import { POST } from './route';

vi.mock('next/headers', () => ({ headers: () => new Headers() }));
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }));

const api = vi.fn<typeof fetch>();

function post(
  action: string,
  cookie?: string,
  headers: Record<string, string> = {},
): ReturnType<typeof POST> {
  const url = `http://localhost/api/auth/${action}`;
  const request = new NextRequest(url, { method: 'POST', headers });
  if (cookie) request.cookies.set(REFRESH_COOKIE_NAME, cookie);
  return POST(request, { params: { action: [action] } });
}

function answer(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status });
}

const cookiesOf = (response: Response) => response.headers.getSetCookie().join('\n');
const FORGOTTEN = new RegExp(`${REFRESH_COOKIE_NAME}=;.*Max-Age=0`);

beforeEach(() => {
  api.mockReset();
  vi.mocked(Sentry.captureMessage).mockReset();
  vi.stubGlobal('fetch', api);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('renewing the session', () => {
  it('gives the page the new access token, and the refresh token to the cookie only', async () => {
    api.mockResolvedValue(
      answer(200, { accessToken: 'new', refreshToken: 'next', user: { id: 'u' }, tenant: null }),
    );

    const response = await post('refresh', 'previous');

    expect(api.mock.lastCall?.[1]?.body).toBe('{"refreshToken":"previous"}');
    expect(await response.json()).toEqual({ accessToken: 'new', user: { id: 'u' }, tenant: null });
    expect(cookiesOf(response)).toMatch(/ecole_refresh_token=next;.*HttpOnly/);
  });

  it.each([400, 401, 403, 404, 422])(
    'takes a refusal (%i) for the end of the session, and forgets the cookie',
    async (status) => {
      api.mockResolvedValue(answer(status, { message: ['refreshToken must be longer'] }));

      const response = await post('refresh', 'damaged');

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ code: 'SESSION_EXPIRED' });
      expect(cookiesOf(response)).toMatch(FORGOTTEN);
    },
  );

  it.each([408, 429, 500, 502, 503])(
    'keeps the cookie when the API cannot answer for now (%i)',
    async (status) => {
      api.mockResolvedValue(answer(status));

      const response = await post('refresh', 'valid');

      expect(response.status).toBe(status);
      expect(cookiesOf(response)).toBe('');
    },
  );

  it('says that there is no session, without asking the API, when there is no cookie', async () => {
    const response = await post('refresh');

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ code: 'NO_SESSION' });
    expect(api).not.toHaveBeenCalled();
  });
});

describe('a form sent by another site', () => {
  it.each(['login', 'register', 'demo-login', 'logout'])(
    'opens or closes no session in the browser of the visitor (%s)',
    async (action) => {
      api.mockResolvedValue(answer(200, { accessToken: 'theirs', refreshToken: 'theirs' }));

      const response = await post(action, 'current', { 'Sec-Fetch-Site': 'cross-site' });

      expect(response.status).toBe(403);
      expect(cookiesOf(response)).toBe('');
      expect(api).not.toHaveBeenCalled();
    },
  );

  it.each(['same-origin', 'same-site', 'none'])('is not what our pages send (%s)', async (site) => {
    api.mockResolvedValue(answer(200, { accessToken: 'mine', refreshToken: 'mine' }));

    const response = await post('login', undefined, { 'Sec-Fetch-Site': site });

    expect(response.status).toBe(200);
  });
});

describe('looking an invitation up', () => {
  it('asks the API, and gives its answer back as it is', async () => {
    const invitation = { bound: true, organizationName: 'École des Oliviers' };
    api.mockResolvedValue(answer(200, invitation));

    const response = await post('invites/lookup');

    expect(String(api.mock.lastCall![0])).toMatch(/\/api\/auth\/invites\/lookup$/);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(invitation);
    expect(cookiesOf(response)).toBe('');
  });
});

describe('signing out', () => {
  it('closes the session of the cookie on the API, then forgets the cookie', async () => {
    api.mockResolvedValue(new Response(null, { status: 204 }));

    const response = await post('logout', 'current');

    const [url, init] = api.mock.lastCall!;
    expect(String(url)).toMatch(/\/api\/auth\/logout$/);
    expect(init?.body).toBe('{"refreshToken":"current"}');
    expect(response.status).toBe(204);
    expect(cookiesOf(response)).toMatch(FORGOTTEN);
    expect(Sentry.captureMessage).not.toHaveBeenCalled();
  });

  it.each([
    ['refuses', () => Promise.resolve(answer(401))],
    ['is down', () => Promise.reject(new TypeError('fetch failed'))],
  ])('forgets the cookie when the API %s, and reports it', async (_, reply) => {
    api.mockImplementation(reply);

    const response = await post('logout', 'current');

    expect(response.status).toBe(204);
    expect(cookiesOf(response)).toMatch(FORGOTTEN);
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(vi.mocked(Sentry.captureMessage).mock.lastCall)).not.toContain('current');
  });

  it('does not wait for ever for an API that does not answer', async () => {
    const limit = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal);
    api.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    );

    const pending = post('logout', 'current');
    await vi.waitFor(() => expect(api).toHaveBeenCalled());
    limit.abort();

    const response = await pending;
    expect(response.status).toBe(204);
    expect(cookiesOf(response)).toMatch(FORGOTTEN);
  });
});
