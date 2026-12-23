import { existsSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { metadata as signInPages } from './[locale]/(auth)/layout';
import robots from './robots';
import sitemap from './sitemap';

vi.mock('next-intl/server', () => ({ getRequestConfig: vi.fn(), getTranslations: vi.fn() }));
vi.mock('@/components/CookieConsent', () => ({ CookieConsent: () => null }));

const SITE = 'https://klasso.example.test';

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_WEB_URL', SITE));
afterEach(() => vi.unstubAllEnvs());

describe('what search engines are given', () => {
  it('lists the home page in each language, with the others beside it', () => {
    const home = sitemap().filter(({ url }) => !url.includes('/legal/'));

    expect(home.map(({ url }) => url)).toEqual(['fr', 'en', 'es', 'ar'].map((l) => `${SITE}/${l}`));
    for (const { alternates } of home) {
      expect(alternates?.languages).toEqual({
        fr: `${SITE}/fr`,
        en: `${SITE}/en`,
        es: `${SITE}/es`,
        ar: `${SITE}/ar`,
        'x-default': `${SITE}/`,
      });
    }
  });

  it('lists each legal text once, at an address that exists', () => {
    const legal = sitemap().filter(({ url }) => url.includes('/legal/'));

    expect(legal).toHaveLength(4);
    for (const { url } of legal) {
      const page = url.replace(`${SITE}/fr/`, '');
      expect(existsSync(path.join(__dirname, '[locale]/(legal)', page, 'page.tsx')), url).toBe(
        true,
      );
    }
  });

  it('opens the public pages to robots, and tells where the list is', () => {
    expect(robots()).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: '/api/' },
      sitemap: `${SITE}/sitemap.xml`,
    });
  });

  it('keeps the sign-in pages out of the results: they are reached by a link', () => {
    expect(signInPages.robots).toEqual({ index: false });
  });
});
