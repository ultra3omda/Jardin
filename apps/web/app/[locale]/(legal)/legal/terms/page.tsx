import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';

import { LegalDocument } from '@/components/legal/legal-document';
import type { Locale } from '@/i18n';
import { TERMS } from '@/lib/legal/content';

export const metadata: Metadata = {
  title: 'CGU / CGV — Klasso',
  description: "Conditions générales d'utilisation et de vente du service Klasso.",
  // The same French text under every language: one address for search engines.
  alternates: { canonical: '/fr/legal/terms' },
};

export default function TermsPage({ params: { locale } }: { params: { locale: Locale } }) {
  setRequestLocale(locale);
  return <LegalDocument doc={TERMS} />;
}
