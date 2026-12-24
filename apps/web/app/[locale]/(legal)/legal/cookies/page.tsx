import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';

import { LegalDocument } from '@/components/legal/legal-document';
import type { Locale } from '@/i18n';
import { COOKIES } from '@/lib/legal/content';

export const metadata: Metadata = {
  title: 'Politique cookies — Klasso',
  description: 'Usage des cookies et traceurs sur Klasso.',
  // The same French text under every language: one address for search engines.
  alternates: { canonical: '/fr/legal/cookies' },
};

export default function CookiesPage({ params: { locale } }: { params: { locale: Locale } }) {
  setRequestLocale(locale);
  return <LegalDocument doc={COOKIES} />;
}
