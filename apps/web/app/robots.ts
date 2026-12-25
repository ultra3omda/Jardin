import type { MetadataRoute } from 'next';

import { siteAddress } from '@/lib/seo/public-metadata';

/** The public pages may all be read; those of the schools ask for an account by themselves. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: new URL('/sitemap.xml', siteAddress()).href,
  };
}
