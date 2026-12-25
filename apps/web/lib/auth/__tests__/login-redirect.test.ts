import { describe, expect, it } from 'vitest';

import { loginPath, safeNextPath } from '../login-redirect';

describe('safeNextPath', () => {
  it.each([
    ['/dashboard', '/dashboard'],
    ['/students/42?tab=bulletin#notes', '/students/42?tab=bulletin#notes'],
    // The router adds the locale: keeping it would give /fr/fr/dashboard.
    ['/fr/dashboard', '/dashboard'],
    ['/ar/students?page=2', '/students?page=2'],
  ])('keeps the page of this site %s', (next, path) => {
    expect(safeNextPath(next)).toBe(path);
  });

  it.each([
    null,
    '',
    'dashboard',
    'https://evil.example/fr/dashboard',
    'javascript:alert(1)',
    '//evil.example',
    '/fr//evil.example',
    '/\\evil.example',
    '/fr/\\evil.example',
    '/\t/evil.example',
    '\\\\evil.example',
  ])('opens the dashboard instead of %j', (next) => {
    expect(safeNextPath(next)).toBe('/dashboard');
  });
});

describe('loginPath', () => {
  it('says why the person is there and where they were going', () => {
    const path = loginPath('ar', { message: 'session-expired', next: '/students?page=2' });

    const { pathname, searchParams } = new URL(path, 'http://localhost');
    expect(pathname).toBe('/ar/login');
    expect(Object.fromEntries(searchParams)).toEqual({
      message: 'session-expired',
      next: '/students?page=2',
    });
  });

  it('is the bare page when there is nothing to say', () => {
    expect(loginPath('fr')).toBe('/fr/login');
  });
});
