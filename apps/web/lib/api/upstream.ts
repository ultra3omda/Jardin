import { headers } from 'next/headers';

const LOCAL_API_URL = 'http://localhost:4000';
const FORWARDED_FOR = 'x-forwarded-for';
const REAL_IP = 'x-real-ip';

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
 * handled: it passes on the address the reverse proxy reported for them.
 *
 * Without it the API sees every visitor of the site as one client — the web
 * server — and they all share a single rate-limit counter and audit address.
 * Only for code that runs inside a request (route handlers, dynamic rendering).
 */
export async function upstreamFetch(input: string | URL, init?: RequestInit): Promise<Response> {
  const outgoing = new Headers(init?.headers);
  if (!outgoing.has(FORWARDED_FOR)) {
    const incoming = headers();
    const visitor = incoming.get(FORWARDED_FOR) ?? incoming.get(REAL_IP);
    if (visitor) outgoing.set(FORWARDED_FOR, visitor);
  }
  return fetch(input, { ...init, headers: outgoing });
}
