import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import type { Locale } from '@/i18n';
import { getTenantBrand } from '@/lib/tenant/brand';
import { buildBrandStyleTag } from '@/lib/tenant/brand-style-tag';

import { SchoolOfAddressProvider } from '../../_components/school-of-address';

interface SchoolLayoutProps {
  children: ReactNode;
  params: { locale: Locale; slug: string };
}

/**
 * The pages around the sign-in, under the address of a school: in its colours from the first
 * paint, with its name, and for its accounts only.
 */
export default async function SchoolLayout({ children, params: { slug } }: SchoolLayoutProps) {
  const school = await getTenantBrand(slug);
  if (!school) notFound();
  const { name, brand } = school;

  return (
    <SchoolOfAddressProvider school={{ slug, name, logoUrl: brand.logoUrl }}>
      <style
        id="tenant-brand-vars"
        dangerouslySetInnerHTML={{ __html: buildBrandStyleTag(brand) }}
      />
      {brand.faviconUrl && <link rel="icon" href={brand.faviconUrl} />}
      {children}
    </SchoolOfAddressProvider>
  );
}

/** What the tab of the browser shows before anybody signs in. */
export async function generateMetadata({
  params: { locale, slug },
}: Pick<SchoolLayoutProps, 'params'>): Promise<Metadata> {
  const school = await getTenantBrand(slug);
  const t = await getTranslations({ locale });
  const name = school ? school.name : t('auth.unknown.title');
  const icon = school?.brand.faviconUrl;
  return {
    title: name ? `${name} — ${t('common.appName')}` : undefined,
    icons: icon ? [{ rel: 'icon', url: icon }] : undefined,
  };
}
