import { headers } from 'next/headers';

const LOCAL_API_URL = 'http://localhost:4000';
const FORWARDED_FOR = 'x-forwarded-for';
const USER_AGENT = 'user-agent';
const USER_AGENT_MAX_LENGTH = 512;
const BAD_GATEWAY = 502;

/**
 * Base address the server side of the web app uses to reach the API.
 *
 * `internal` wins when set: on the server the API is one hop away on the
 * private network, so there is no reason to go back out through the public
 * reverse proxy. Empty strings are skipped on purpose (an env var that exists
 * but is `""` would otherwise yield a relative address and crash `fetch`).
 */
export function resolveUpstreamUrl(
  internal: string | undefined,
  publicUrl: string | undefined,
  legacy: string | undefined,
): string {
  const url = internal || publicUrl || legacy || LOCAL_API_URL;
  if (!/^https?:\/\//.test(url)) {
    throw new Error(`The API address must be an absolute http(s) URL. Got: "${url}"`);
  }
  return url;
}

// `process.env.NEXT_PUBLIC_API_URL` must stay a literal member expression: Next
// inlines it at build time. `API_INTERNAL_URL` is read when the server starts.
export const API_URL = resolveUpstreamUrl(
  process.env.API_INTERNAL_URL,
  process.env.NEXT_PUBLIC_API_URL,
  process.env.API_URL,
);

/**
 * `fetch` towards the API, on behalf of the visitor whose request is being
 * handled: it passes on the address the reverse proxy reported for them, and
 * their browser.
 *
 * Without the address, the API sees every visitor of the site as one client —
 * the web server — and they all share a single rate-limit counter and audit
 * address. Without the browser, all their sessions have the same name in the
 * profile. Only for code that runs inside a request (route handlers, dynamic
 * rendering).
 *
 * The address comes from `x-forwarded-for` only: the reverse proxy overwrites
 * it, whereas a client can send its own `x-real-ip`.
 *
 * When the API cannot be reached at all (restarting, network), the answer is a
 * 502 the caller relays like any other upstream status, not an exception.
 */
export async function upstreamFetch(input: string | URL, init?: RequestInit): Promise<Response> {
  const incoming = headers();
  const outgoing = new Headers(init?.headers);
  const visitor = incoming.get(FORWARDED_FOR);
  if (visitor && !outgoing.has(FORWARDED_FOR)) outgoing.set(FORWARDED_FOR, visitor);
  const browser = incoming.get(USER_AGENT)?.slice(0, USER_AGENT_MAX_LENGTH);
  if (browser && !outgoing.has(USER_AGENT)) outgoing.set(USER_AGENT, browser);
  try {
    return await fetch(input, { ...init, headers: outgoing });
  } catch {
    return Response.json(
      { code: 'UPSTREAM_UNAVAILABLE', message: 'The API is temporarily unavailable.' },
      { status: BAD_GATEWAY },
    );
  }
}
