/**
 * Stand-in for the Klasso API in unit tests. It answers `fetch` with real
 * Response objects, so statuses, empty bodies and JSON parsing behave exactly
 * as they do in the app.
 */
export interface ApiCall {
  method: string;
  path: string;
  query: Record<string, string>;
  authorization: string | null;
  contentType: string | null;
  body: unknown;
}

type Answer = Response | Promise<Response>;
type Handler = (call: ApiCall, nth: number) => Answer;

export interface FakeApi {
  calls: ApiCall[];
  /** Calls received by one route, e.g. `callsTo('POST /api/auth/refresh')`. */
  callsTo: (route: string) => ApiCall[];
}

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** What NestJS sends when a handler returns null: a success with no body at all. */
export function empty(status = 200): Response {
  return new Response(null, { status });
}

/** What `fetch` does when the phone has no network. */
export function networkDown(): Promise<Response> {
  return Promise.reject(new TypeError('Network request failed'));
}

/** A server that accepts the connection and never answers; ends when the caller aborts. */
export function silence(): Promise<Response> {
  return new Promise<Response>(() => undefined);
}

function readBody(body: unknown): unknown {
  return typeof body === 'string' ? (JSON.parse(body) as unknown) : body;
}

function untilAborted(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_, reject) => {
    signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  });
}

/**
 * Install the fake for the current test. Routes are keyed by `METHOD /path`
 * (query string excluded); a call to an undeclared route fails the test.
 */
export function installFakeApi(routes: Record<string, Handler>): FakeApi {
  const calls: ApiCall[] = [];
  const callsTo = (route: string) => calls.filter((c) => `${c.method} ${c.path}` === route);

  global.fetch = jest.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const headers = new Headers(init.headers);
    const call: ApiCall = {
      method: init.method ?? 'GET',
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      authorization: headers.get('authorization'),
      contentType: headers.get('content-type'),
      body: readBody(init.body),
    };
    calls.push(call);
    const route = `${call.method} ${call.path}`;
    const handler = routes[route];
    if (!handler) throw new Error(`Unexpected API call: ${route}`);
    return Promise.race([handler(call, callsTo(route).length), untilAborted(init.signal)]);
  }) as unknown as typeof fetch;

  return { calls, callsTo };
}

function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** An unsigned token with the claims the API really puts in its access tokens. */
export function fakeAccessToken(userId: string, label = 'a', lifetimeSec = 900): string {
  const iat = 1_700_000_000;
  const claims = { sub: userId, role: 'TEACHER', iat, exp: iat + lifetimeSec };
  return `${base64Url({ alg: 'HS256' })}.${base64Url(claims)}.${label}`;
}
