import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { locales, type Locale } from '@/i18n';

/**
 * What a link to the site shows when it is sent to somebody. A plain file: as
 * an `opengraph-image` next to the pages, Next would answer with a copy of it
 * under any made-up address, and keep each one.
 */
const SHARE_PICTURE = {
  url: '/share.png',
  width: 1200,
  height: 630,
  alt: "Klasso. L'école à l'ère numérique — المدرسة في عصر رقمي",
};

/** Where the site is, for the addresses that search engines and social networks keep. */
export const siteAddress = () => new URL(process.env.NEXT_PUBLIC_WEB_URL || 'https://klasso.tn');

/** Title and description of every page that does not have its own, in the visitor's language. */
export async function siteMetadata(locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale });
  return {
    metadataBase: siteAddress(),
    title: `${t('common.appName')} — ${t('common.tagline')}`,
    description: t('landing.hero.description'),
    openGraph: { siteName: 'Klasso', images: [SHARE_PICTURE] },
    twitter: { card: 'summary_large_image' },
  };
}

/**
 * The public home page exists once per language. The list of its versions is the
 * one the middleware sends in its `Link` header: the two must not disagree.
 */
export const HOME_VERSIONS = {
  ...Object.fromEntries(locales.map((language) => [language, `/${language}`])),
  'x-default': '/',
};

export async function landingMetadata(locale: Locale): Promise<Metadata> {
  const site = await siteMetadata(locale);
  const { title, description, openGraph } = site;
  return {
    ...site,
    alternates: {
      canonical: `/${locale}`,
      languages: HOME_VERSIONS,
    },
    openGraph: {
      ...openGraph,
      type: 'website',
      locale,
      url: `/${locale}`,
      title: title ?? undefined,
      description: description ?? undefined,
    },
  };
}
