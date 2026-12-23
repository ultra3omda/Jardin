import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';
import {
  clearRefreshCookie,
  refreshCookieOptions,
  setRefreshCookie,
  subdomainCookieDomain,
} from '../cookies';

/** Minimal NextResponse stand-in: clearRefreshCookie only touches `headers`. */
function mockResponse(): NextResponse {
  return { headers: new Headers() } as unknown as NextResponse;
}

describe('subdomainCookieDomain', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns `.<base>` in subdomain mode', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'true');
    vi.stubEnv('NEXT_PUBLIC_BASE_DOMAIN', 'klasso.tn');
    expect(subdomainCookieDomain()).toBe('.klasso.tn');
  });

  it('returns undefined in path mode (host-only cookie)', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'false');
    expect(subdomainCookieDomain()).toBeUndefined();
  });

  it('omits the domain from refresh cookie options in path mode', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'false');
    expect(refreshCookieOptions().domain).toBeUndefined();
  });
});

describe('clearRefreshCookie', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('clears only the host-only cookie when no base domain is known', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'false');
    vi.stubEnv('NEXT_PUBLIC_BASE_DOMAIN', '');
    const res = mockResponse();
    clearRefreshCookie(res);
    const cookies = res.headers.getSetCookie();
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toContain('ecole_refresh_token=;');
    expect(cookies[0]).toContain('Max-Age=0');
    expect(cookies[0]).not.toContain('Domain=');
  });

  it('clears BOTH host-only and .<base>-scoped cookies in subdomain mode', () => {
    // Regression: a session created before subdomain mode has a host-only
    // cookie; a domain-scoped-only clear cannot delete it → user stuck logged in.
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'true');
    vi.stubEnv('NEXT_PUBLIC_BASE_DOMAIN', 'klasso.tn');
    const res = mockResponse();
    clearRefreshCookie(res);
    const cookies = res.headers.getSetCookie();
    expect(cookies).toHaveLength(2);
    expect(cookies.some((c) => !c.includes('Domain='))).toBe(true);
    expect(cookies.some((c) => c.includes('Domain=.klasso.tn'))).toBe(true);
    expect(cookies.every((c) => c.includes('Max-Age=0'))).toBe(true);
  });

  it('also clears the .<base>-scoped cookie in path mode', () => {
    // Regression: a session opened while the site ran in subdomain mode left a
    // `Domain=.<base>` cookie. In path mode a host-only clear cannot delete it:
    // the middleware keeps seeing a session, the API keeps refusing it, and the
    // visitor is stuck on a spinner without ever reaching the login page.
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'false');
    vi.stubEnv('NEXT_PUBLIC_BASE_DOMAIN', 'klasso.tn');
    const res = mockResponse();
    clearRefreshCookie(res);
    const cookies = res.headers.getSetCookie();
    expect(cookies).toHaveLength(2);
    expect(cookies.some((c) => !c.includes('Domain='))).toBe(true);
    expect(cookies.some((c) => c.includes('Domain=.klasso.tn'))).toBe(true);
    expect(cookies.every((c) => c.includes('Max-Age=0'))).toBe(true);
  });
});

describe('setRefreshCookie', () => {
  const TOKEN = 'refresh-token-value';

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sets a host-only cookie and expires the .<base>-scoped one in path mode', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'false');
    vi.stubEnv('NEXT_PUBLIC_BASE_DOMAIN', 'klasso.tn');
    const res = NextResponse.json({});

    setRefreshCookie(res, TOKEN);

    const cookies = res.headers.getSetCookie();
    const fresh = cookies.filter((c) => c.startsWith(`ecole_refresh_token=${TOKEN}`));
    const expired = cookies.filter((c) => c.startsWith('ecole_refresh_token=;'));
    expect(cookies).toHaveLength(2);
    expect(fresh).toHaveLength(1);
    expect(fresh[0]).not.toMatch(/Domain=/i);
    expect(fresh[0]).toMatch(/HttpOnly/i);
    expect(expired).toHaveLength(1);
    expect(expired[0]).toContain('Domain=.klasso.tn');
    expect(expired[0]).toContain('Max-Age=0');
  });

  it('sets only the host-only cookie when no base domain is known', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'false');
    vi.stubEnv('NEXT_PUBLIC_BASE_DOMAIN', '');
    const res = NextResponse.json({});

    setRefreshCookie(res, TOKEN);

    const cookies = res.headers.getSetCookie();
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toContain(`ecole_refresh_token=${TOKEN}`);
    expect(cookies[0]).not.toMatch(/Domain=/i);
  });

  it('keeps setting the .<base>-scoped cookie in subdomain mode', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_SUBDOMAIN', 'true');
    vi.stubEnv('NEXT_PUBLIC_BASE_DOMAIN', 'klasso.tn');
    const res = NextResponse.json({});

    setRefreshCookie(res, TOKEN);

    const cookies = res.headers.getSetCookie();
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toContain(`ecole_refresh_token=${TOKEN}`);
    expect(cookies[0]).toMatch(/Domain=\.?klasso\.tn/i);
  });
});
