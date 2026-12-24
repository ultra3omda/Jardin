import * as Sentry from '@sentry/nextjs';
import { NextRequest, NextResponse } from 'next/server';
import { NO_SESSION, SESSION_EXPIRED } from '@/lib/api/api-error';
import { REFRESH_COOKIE_NAME, clearRefreshCookie, setRefreshCookie } from '@/lib/auth/cookies';
import type { AuthResponse } from '@/lib/auth/types';
import { API_URL, upstreamFetch } from '@/lib/api/upstream';

interface Context {
  params: { action?: string[] };
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** The 4xx answers that say nothing about the session: too slow, too many requests. */
const TEMPORARY_REFUSALS = [408, 429];

/** How long signing out waits for the API (ms): the person must not be kept from leaving. */
const LOGOUT_TIMEOUT = 5_000;

export async function POST(request: NextRequest, ctx: Context): Promise<NextResponse> {
  // Any page of the web can make a browser send us a form. Signed in that way to
  // somebody else's account, a visitor would hand over what they type there.
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  }
  const action = ctx.params.action?.join('/') ?? '';
  switch (action) {
    case 'login':
    case 'register':
    case 'demo-login': // V7 — same shape: strip refreshToken into httpOnly cookie
      return proxyAuthAction(request, action);
    case 'refresh':
      return proxyRefresh(request);
    case 'logout':
      return proxyLogout(request);
    // V1.5 — public endpoints (no cookie, no upstream auth required)
    case 'email/verify':
    case 'invites/lookup':
    case 'password/forgot':
    case 'password/reset':
      return proxyPassthroughPost(request, action, false);
    // V1.5 — authenticated endpoint (browser must attach Bearer)
    case 'email/resend':
      return proxyPassthroughPost(request, action, true);
    default:
      return NextResponse.json({ message: 'Unknown auth action' }, { status: 404 });
  }
}

export async function GET(request: NextRequest, ctx: Context): Promise<NextResponse> {
  const action = ctx.params.action?.join('/') ?? '';
  if (action !== 'me') {
    return NextResponse.json({ message: 'Unknown auth action' }, { status: 404 });
  }
  const auth = request.headers.get('authorization');
  if (!auth) {
    return NextResponse.json({ message: 'Missing Authorization header' }, { status: 401 });
  }
  const upstream = await upstreamFetch(`${API_URL}/api/auth/me`, {
    method: 'GET',
    headers: { Authorization: auth },
  });
  return forwardJson(upstream);
}

/**
 * Proxies /login and /register. On success: strips the refresh token from
 * the body, sets it as an httpOnly cookie, and returns the remaining
 * { accessToken, user, tenant } to the browser.
 */
async function proxyAuthAction(request: NextRequest, action: string): Promise<NextResponse> {
  const body = await request.text();
  const upstream = await upstreamFetch(`${API_URL}/api/auth/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

  if (!upstream.ok) {
    return forwardJson(upstream);
  }

  const data = (await upstream.json()) as AuthResponse;
  const { refreshToken, ...session } = data;
  const response = NextResponse.json(session, { status: upstream.status });
  setRefreshCookie(response, refreshToken);
  return response;
}

/**
 * Proxies /refresh. The browser doesn't send the token in the body — we
 * pull it from the httpOnly cookie and forward it to the API.
 *
 * The browser gets a 401 when it has no valid session, and only then: expired,
 * revoked, or a damaged cookie, which the API refuses with a 400. The cookie is
 * cleared, or the middleware would take the visitor for signed in and keep them
 * away from the login page. Any other failure is temporary and keeps it.
 */
async function proxyRefresh(request: NextRequest): Promise<NextResponse> {
  const cookie = request.cookies.get(REFRESH_COOKIE_NAME);
  if (!cookie) {
    return NextResponse.json({ code: NO_SESSION }, { status: 401 });
  }
  const upstream = await upstreamFetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: cookie.value }),
  });

  if (isSessionRefused(upstream.status)) {
    const response = NextResponse.json({ code: SESSION_EXPIRED }, { status: 401 });
    clearRefreshCookie(response);
    return response;
  }
  if (!upstream.ok) return forwardJson(upstream);

  const data = (await upstream.json()) as AuthResponse;
  const { refreshToken, ...session } = data;
  const response = NextResponse.json(session);
  setRefreshCookie(response, refreshToken);
  return response;
}

function isSessionRefused(status: number): boolean {
  return status >= 400 && status < 500 && !TEMPORARY_REFUSALS.includes(status);
}

/**
 * Proxies /logout. The refresh token of the cookie is what tells the API which
 * session to close: the access token may have expired. We always clear the
 * local cookie so the user is logged out on this device regardless.
 */
async function proxyLogout(request: NextRequest): Promise<NextResponse> {
  const cookie = request.cookies.get(REFRESH_COOKIE_NAME);
  if (cookie) {
    const upstream = await upstreamFetch(`${API_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: cookie.value }),
      signal: AbortSignal.timeout(LOGOUT_TIMEOUT),
    });
    if (!upstream.ok) {
      Sentry.captureMessage('A session stays open on the API after signing out', {
        level: 'warning',
        extra: { status: upstream.status },
      });
    }
  }
  const response = new NextResponse(null, { status: 204 });
  clearRefreshCookie(response);
  return response;
}

async function forwardJson(upstream: Response): Promise<NextResponse> {
  const text = await upstream.text();
  return new NextResponse(text || null, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
    },
  });
}

/**
 * Generic body+optional-Bearer passthrough for endpoints that don't touch
 * the refresh cookie (email verify/resend, invitation lookup, password forgot/reset).
 * The request body is forwarded verbatim; the Authorization header is only
 * forwarded when `requireAuth` is true.
 */
async function proxyPassthroughPost(
  request: NextRequest,
  action: string,
  requireAuth: boolean,
): Promise<NextResponse> {
  const body = await request.text();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (requireAuth) {
    const auth = request.headers.get('authorization');
    if (!auth) {
      return NextResponse.json({ message: 'Missing Authorization header' }, { status: 401 });
    }
    headers.Authorization = auth;
  }
  const upstream = await upstreamFetch(`${API_URL}/api/auth/${action}`, {
    method: 'POST',
    headers,
    body,
  });
  return forwardJson(upstream);
}
