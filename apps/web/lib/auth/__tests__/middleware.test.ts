import { readdirSync } from 'node:fs';

import { NextRequest, NextResponse } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import { routing } from '@/i18n/locale-routing';
import { middleware } from '@/middleware';

import { REFRESH_COOKIE_NAME } from '../cookies';

const languages = vi.hoisted(() => ({ rules: undefined as unknown }));

// Vitest cannot load this one. It only gets the visitors we let through.
vi.mock('next-intl/middleware', () => ({
  default: (rules: unknown) => {
    languages.rules = rules;
    return () => NextResponse.next();
  },
}));

const ORIGIN = 'http://localhost:3000';

/** Where the middleware sends this visitor, `null` when it lets them through. */
function redirectOf(path: string, { signedIn = false } = {}): string | null {
  const request = new NextRequest(new URL(path, ORIGIN));
  if (signedIn) request.cookies.set(REFRESH_COOKIE_NAME, 'a-refresh-token');
  const location = middleware(request).headers.get('location');
  return location && location.replace(ORIGIN, '');
}

describe('a visitor without a session', () => {
  it('is asked to sign in, then taken to the very page they wanted', () => {
    expect(redirectOf('/fr/students/42?tab=bulletin')).toBe(
      `/fr/login?next=${encodeURIComponent('/students/42?tab=bulletin')}`,
    );
    expect(redirectOf('/ar/dashboard')).toBe(`/ar/login?next=${encodeURIComponent('/dashboard')}`);
  });

  it('is asked to sign in for every section of the back-office', () => {
    const sections = readdirSync('app/[locale]/(app)', { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => name)
      // Next.js serves no page from a folder that starts with an underscore.
      .filter((name) => !name.startsWith('_'));
    expect(sections.length).toBeGreaterThan(30);

    const open = [...sections, 'onboarding'].filter(
      (section) => !redirectOf(`/fr/${section}`)?.startsWith('/fr/login?'),
    );

    expect(open).toEqual([]);
  });

  it('reads the public pages freely', () => {
    expect(redirectOf('/fr')).toBeNull();
    expect(redirectOf('/fr/login')).toBeNull();
    expect(redirectOf('/fr/register?token=abc')).toBeNull();
    expect(redirectOf('/fr/t/demo-ecole/login')).toBeNull();
  });
});

describe('the language of a visitor', () => {
  it('is remembered for a year, by the links and the middleware alike', () => {
    const aYear = 365 * 24 * 60 * 60;
    expect(routing.localeCookie).toEqual({ maxAge: aYear });
    expect(languages.rules).toBe(routing);
  });
});

describe('a visitor with a session', () => {
  const signedIn = true;

  it('enters the back-office', () => {
    expect(redirectOf('/fr/students', { signedIn })).toBeNull();
  });

  it('does not sign in twice: the login page leads to the page they wanted', () => {
    expect(redirectOf('/fr/login', { signedIn })).toBe('/fr/dashboard');
    expect(redirectOf('/fr/login?next=/fr/messages?with=7', { signedIn })).toBe(
      '/fr/messages?with=7',
    );
    expect(redirectOf('/fr/login?next=//evil.example', { signedIn })).toBe('/fr/dashboard');
  });

  it('can still open an invitation, which may be for another account', () => {
    expect(redirectOf('/fr/register?token=abc', { signedIn })).toBeNull();
    expect(redirectOf('/fr/register', { signedIn })).toBe('/fr/dashboard');
  });

  it('can still read what the login page has to say', () => {
    expect(redirectOf('/fr/login?message=password-changed', { signedIn })).toBeNull();
  });
});
