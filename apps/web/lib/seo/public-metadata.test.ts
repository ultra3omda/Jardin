import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ar from '@/messages/ar.json';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import fr from '@/messages/fr.json';

import { landingMetadata, siteMetadata } from './public-metadata';

const MESSAGES = { fr, en, es, ar };

vi.mock('next-intl/server', () => ({
  getRequestConfig: vi.fn(),
  getTranslations: async ({ locale }: { locale: keyof typeof MESSAGES }) =>
    createTranslator({ locale, messages: MESSAGES[locale] }),
}));

afterEach(() => vi.unstubAllEnvs());

describe('what search engines and social networks are told', () => {
  it.each(['fr', 'en', 'es', 'ar'] as const)(
    'is in the language of the page (%s)',
    async (locale) => {
      const { title, description, openGraph } = await landingMetadata(locale);

      expect(title).toBe(`Klasso — ${MESSAGES[locale].common.tagline}`);
      expect(description).toBe(MESSAGES[locale].landing.hero.description);
      expect(openGraph).toMatchObject({ title, description, locale, url: `/${locale}` });
    },
  );

  it('names one address per language, the same as the middleware does', async () => {
    expect((await landingMetadata('ar')).alternates).toEqual({
      canonical: '/ar',
      languages: { fr: '/fr', en: '/en', es: '/es', ar: '/ar', 'x-default': '/' },
    });
  });

  it.each([
    ['https://preprod.klasso.tn', 'https://preprod.klasso.tn/'],
    ['', 'https://klasso.tn/'],
  ])('gives full addresses, on the site it was built for (%s)', async (site, base) => {
    vi.stubEnv('NEXT_PUBLIC_WEB_URL', site);

    expect((await siteMetadata('fr')).metadataBase?.href).toBe(base);
  });
});
