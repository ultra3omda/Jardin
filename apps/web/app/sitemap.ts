import type { MetadataRoute } from 'next';

import { defaultLocale, locales } from '@/i18n';
import { LEGAL_DOCS } from '@/lib/legal/content';
import { HOME_VERSIONS, siteAddress } from '@/lib/seo/public-metadata';

/** What can be found from a search: the home page in each language, and the legal texts. */
export default function sitemap(): MetadataRoute.Sitemap {
  const site = siteAddress();
  const at = (path: string) => new URL(path, site).href;
  const languages = Object.fromEntries(
    Object.entries(HOME_VERSIONS).map(([language, path]) => [language, at(path)]),
  );
  return [
    ...locales.map((locale) => ({ url: at(`/${locale}`), alternates: { languages } })),
    ...Object.values(LEGAL_DOCS).map(({ slug, updatedAt }) => ({
      url: at(`/${defaultLocale}/legal/${slug}`),
      lastModified: updatedAt,
    })),
  ];
}
