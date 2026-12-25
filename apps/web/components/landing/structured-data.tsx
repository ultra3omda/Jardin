import { useLocale, useTranslations } from 'next-intl';

import { locales } from '@/i18n';
import { siteAddress } from '@/lib/seo/public-metadata';

import { TIERS } from './tiers';

/** The icon of Klasso: square and on its own background, as search engines want a logo. */
const LOGO = '/apple-icon.png';

/** The prices as the page writes them, for a student and a month; a year is told in words. */
function useOffers() {
  const t = useTranslations('landing.pricing.tiers');
  return TIERS.map(({ key }) => {
    const price = { price: t(`${key}.price`), priceCurrency: 'TND' };
    const unitText = t(`${key}.unit`);
    return {
      '@type': 'Offer',
      name: t(`${key}.name`),
      description: `${price.price} ${unitText} ${t(`${key}.annualNote`)}. ${t(`${key}.limit`)}.`,
      ...price,
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        ...price,
        unitText,
        valueAddedTaxIncluded: false,
      },
    };
  });
}

/**
 * What Klasso is and what it costs, in the form that search engines read (schema.org). It takes
 * the texts of the page and adds nothing to them: no rating, no number of customers.
 */
export function StructuredData() {
  const locale = useLocale();
  const t = useTranslations();
  const address = (path: string) => new URL(path, siteAddress()).href;
  const organization = {
    '@type': 'Organization',
    '@id': address('/#organization'),
    name: t('common.appName'),
    url: address('/'),
    logo: address(LOGO),
  };
  const software = {
    '@type': 'SoftwareApplication',
    name: t('common.appName'),
    description: t('landing.hero.description'),
    url: address(`/${locale}`),
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
    inLanguage: locales,
    offers: useOffers(),
    publisher: { '@id': organization['@id'] },
  };
  const data = { '@context': 'https://schema.org', '@graph': [organization, software] };
  return (
    <script
      type="application/ld+json"
      // A text with `</script>` in it would end the block: `<` is written otherwise.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
