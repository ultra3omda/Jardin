import { vi } from 'vitest';

import type { AuthSessionResponse } from '../types';

export function sessionOf(accessToken: string, userId = 'director'): AuthSessionResponse {
  return {
    accessToken,
    user: { id: userId, role: 'SCHOOL_ADMIN' } as AuthSessionResponse['user'],
    tenant: { id: 'school', slug: 'school' } as AuthSessionResponse['tenant'],
  };
}

/** What `fetch` does without a connection. */
export const noNetwork = (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch'));

export function jsonAnswer(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

interface Call {
  method: string;
  path: string;
  token?: string;
  body?: unknown;
}

/**
 * Stands for our own server in the tests of the session: it accepts one access
 * token at a time, refuses the others with a 401, and hands out `fresh` as the
 * new one when the session is renewed.
 */
export function fakeApi({ valid = 'fresh', fresh = sessionOf('fresh') } = {}) {
  const calls: Call[] = [];
  const api = {
    calls,
    /** Requests that reached this path. */
    to: (path: string) => calls.filter((call) => call.path === path),
    /** Replace these to change how the server behaves. */
    refresh: async (): Promise<Response> => jsonAnswer(200, fresh),
    signOut: async (): Promise<Response> => jsonAnswer(204),
    answer: async (call: Call): Promise<Response> =>
      call.token === valid
        ? jsonAnswer(200, { ok: true })
        : jsonAnswer(401, { statusCode: 401, message: 'Unauthorized' }),
  };
  const fetch = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const authorization = new Headers(init.headers).get('authorization');
    const call: Call = {
      method: init.method ?? 'GET',
      path: String(input),
      token: authorization?.replace('Bearer ', ''),
      body: init.body ?? undefined,
    };
    calls.push(call);
    if (call.path === '/api/auth/refresh') return api.refresh();
    if (call.path === '/api/auth/logout') return api.signOut();
    return api.answer(call);
  });
  vi.stubGlobal('fetch', fetch);
  return api;
}
