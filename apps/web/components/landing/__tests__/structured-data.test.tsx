import { readFileSync } from 'node:fs';
import path from 'node:path';

import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Locale } from '@/i18n';
import { LOCALES, MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';

import { Pricing } from '../pricing';
import { StructuredData } from '../structured-data';

const SITE = 'https://klasso.example.test';

interface Offer {
  name: string;
  description: string;
  price: string;
  priceCurrency: string;
  priceSpecification: object;
}

/** The block as it is written in the page. */
const written = (page: HTMLElement) =>
  page.querySelector('script[type="application/ld+json"]')?.innerHTML ?? '';

/** The two things that a search engine reads in the block of a language. */
function told(locale: Locale) {
  const { container, unmount } = renderInLocale(<StructuredData />, locale);
  const { '@context': vocabulary, '@graph': things } = JSON.parse(written(container));
  unmount();
  const [organization, { offers, ...software }] = things;
  return { vocabulary, organization, software, offers: offers as Offer[] };
}

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_WEB_URL', SITE));
afterEach(() => vi.unstubAllEnvs());

describe('what search engines read about Klasso', () => {
  it.each(LOCALES)('names it and describes it as the page does, nothing more (%s)', (locale) => {
    const { appName } = MESSAGES[locale].common;
    const { vocabulary, organization, software } = told(locale);

    expect(vocabulary).toBe('https://schema.org');
    expect(organization).toEqual({
      '@type': 'Organization',
      '@id': `${SITE}/#organization`,
      name: appName,
      url: `${SITE}/`,
      logo: `${SITE}/apple-icon.png`,
    });
    expect(software).toEqual({
      '@type': 'SoftwareApplication',
      name: appName,
      description: MESSAGES[locale].landing.hero.description,
      url: `${SITE}/${locale}`,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      inLanguage: ['fr', 'en', 'es', 'ar'],
      publisher: { '@id': organization['@id'] },
    });
  });

  it('gives a logo that exists, square and at least 112 pixels wide', () => {
    const { pathname } = new URL(told('fr').organization.logo);

    // The icon is in `app`: Next.js serves it at the root of the site.
    const png = readFileSync(path.join(__dirname, '../../../app', pathname));
    // A PNG file states its width, then its height, from its 17th byte.
    const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    expect(width).toBe(height);
    expect(width).toBeGreaterThanOrEqual(112);
  });

  it('stays in one piece whatever its texts hold', () => {
    const { landing, ...others } = MESSAGES.fr;
    const hero = { ...landing.hero, description: "'</script><script>'" };
    const { container } = render(
      <NextIntlClientProvider
        locale="fr"
        messages={{ ...others, landing: { ...landing, hero } }}
        timeZone="Africa/Tunis"
      >
        <StructuredData />
      </NextIntlClientProvider>,
    );

    expect(written(container)).not.toContain('<');
    expect(JSON.parse(written(container))['@graph'][1].description).toBe('</script><script>');
  });
});

describe('the prices that search engines read', () => {
  const letters = (text: string | null) => (text ?? '').replace(/[\s.]/g, '');

  it.each(LOCALES)('are the ones of the page, plan by plan (%s)', (locale) => {
    const { offers } = told(locale);
    const { cta } = MESSAGES[locale].landing.pricing;
    renderInLocale(<Pricing />, locale);

    expect(screen.getAllByRole('link', { name: cta })).toHaveLength(offers.length);
    for (const { name, description, price } of offers) {
      const card = screen.getByRole('heading', { name }).parentElement;
      expect(letters(card!.textContent)).toBe(letters(`${name}${description}${cta}`));
      expect(description).toMatch(new RegExp(`^${price} `));
    }
  });

  it.each(LOCALES)(
    'are numbers in dinars, for a student and a month, without tax (%s)',
    (locale) => {
      const { tiers } = MESSAGES[locale].landing.pricing;

      const { offers } = told(locale);

      const prices = (all: Offer[]) => all.map(({ price }) => price);
      expect(prices(offers)).toEqual(prices(told('fr').offers));
      for (const { price, priceCurrency, priceSpecification } of offers) {
        // « 6,5 » would be read by a person, and by no machine.
        expect(price).toMatch(/^\d+(\.\d+)?$/);
        expect(priceCurrency).toBe('TND');
        expect(priceSpecification).toEqual({
          '@type': 'UnitPriceSpecification',
          price,
          priceCurrency,
          unitText: tiers.starter.unit,
          valueAddedTaxIncluded: false,
        });
      }
    },
  );
});
