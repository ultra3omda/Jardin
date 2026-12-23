import type { NextResponse } from 'next/server';

export const REFRESH_COOKIE_NAME = 'ecole_refresh_token';

/** 30 days, matches the API's default JWT_REFRESH_EXPIRES_IN. */
const REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

export interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax';
  path: '/';
  maxAge: number;
  /** V1.7-A — `.klasso.tn` in subdomain mode so the refresh cookie is shared
   *  across every `<slug>.klasso.tn`. Omitted (host-only) otherwise. */
  domain?: string;
}

/**
 * Cookie `Domain` attribute. In subdomain mode the refresh cookie must be
 * readable on every `<slug>.klasso.tn`, so we scope it to `.<base>`. In path
 * mode (apex / Vercel preview) we return undefined → host-only cookie (R1: a
 * `.klasso.tn` domain cookie would not apply on `*.vercel.app` anyway).
 */
export function subdomainCookieDomain(): string | undefined {
  const base = process.env.NEXT_PUBLIC_BASE_DOMAIN;
  const enabled = process.env.NEXT_PUBLIC_ENABLE_SUBDOMAIN === 'true';
  return enabled && base ? `.${base}` : undefined;
}

/**
 * Cookie attributes for the refresh token. httpOnly + Secure + SameSite=Lax
 * is the standard recipe for refresh tokens served from a same-origin
 * Route Handler proxy. We DO NOT use SameSite=Strict because that would
 * break OAuth-style redirects later.
 */
export function refreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: REFRESH_COOKIE_MAX_AGE,
    domain: subdomainCookieDomain(),
  };
}

/**
 * `.<base>`: the scope the refresh cookie has in subdomain mode. A browser may
 * hold such a cookie whatever the current mode — the site ran in subdomain mode
 * before, or another host of the same base domain set it — so it is expired
 * whenever this host is not the one maintaining it.
 */
function baseCookieDomain(): string | undefined {
  const base = process.env.NEXT_PUBLIC_BASE_DOMAIN;
  return base ? `.${base}` : undefined;
}

export function setRefreshCookie(response: NextResponse, token: string): void {
  const options = refreshCookieOptions();
  response.cookies.set(REFRESH_COOKIE_NAME, token, options);

  // Host-only mode: a leftover `.<base>` cookie carries the same name, so the
  // browser would send both and the stale one could win. Expire it. Appended
  // raw, after `cookies.set`, because that API keeps one cookie per name.
  const legacyDomain = baseCookieDomain();
  if (!options.domain && legacyDomain) {
    response.headers.append('Set-Cookie', serializeClearCookie(legacyDomain));
  }
}

/** Serialize an expiring (Max-Age=0) refresh cookie, optionally scoped to `domain`. */
function serializeClearCookie(domain?: string): string {
  const parts = [`${REFRESH_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  if (domain) parts.push(`Domain=${domain}`);
  return parts.join('; ');
}

/**
 * Clear the refresh cookie. A cookie set host-only (`klasso.tn`) and one set
 * with `Domain=.klasso.tn` are DISTINCT cookies, so a single domain-scoped
 * clear cannot delete a host-only cookie (and vice-versa). We therefore emit
 * BOTH clears whenever the base domain is known, in either mode: a session
 * may predate a mode switch in one direction or the other. A cookie that is
 * left behind keeps the middleware convinced there is a session while the API
 * refuses it — the visitor can then neither log out nor reach the login page.
 * Uses raw Set-Cookie appends so both headers (same cookie name, different
 * Domain) are emitted.
 */
export function clearRefreshCookie(response: NextResponse): void {
  response.headers.append('Set-Cookie', serializeClearCookie());
  const domain = baseCookieDomain();
  if (domain) {
    response.headers.append('Set-Cookie', serializeClearCookie(domain));
  }
}
