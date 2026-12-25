import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

import { landingMetadata, siteMetadata } from './public-metadata';

const MESSAGES = { fr, en, es, ar };

interface OGImage {
  url: string;
  width: number;
  height: number;
  alt: string;
}

vi.mock('next-intl/server', () => ({
  getTranslations: async ({ locale }: { locale: keyof typeof MESSAGES }) =>
    createTranslator({ locale, messages: MESSAGES[locale] }),
}));

afterEach(() => vi.unstubAllEnvs());

describe('what search engines and social networks are told', () => {
  it.each(['fr', 'en', 'es', 'ar'] as const)(
    'is in the language of the page (%s)',
    async (locale) => {
      const { title, description, openGraph } = await landingMetadata(locale);

      const { appName, tagline } = MESSAGES[locale].common;
      expect(title).toBe(`${appName} — ${tagline}`);
      expect(description).toBe(MESSAGES[locale].landing.hero.description);
      expect(openGraph).toMatchObject({ title, description, locale, url: `/${locale}` });
    },
  );

  it('includes a picture, of the size that is announced', async () => {
    const [image] = [(await siteMetadata('fr')).openGraph?.images].flat() as OGImage[];

    expect((await landingMetadata('ar')).openGraph?.images).toEqual([image]);
    const png = readFileSync(path.join(__dirname, '../../public', image!.url));
    // A PNG file states its width, then its height, from its 17th byte.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([image!.width, image!.height]);
    expect(image!.alt).toContain('Klasso');
  });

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
