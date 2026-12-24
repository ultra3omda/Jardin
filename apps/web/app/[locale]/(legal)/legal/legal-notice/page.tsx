import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';

import { LegalDocument } from '@/components/legal/legal-document';
import type { Locale } from '@/i18n';
import { LEGAL_NOTICE } from '@/lib/legal/content';

export const metadata: Metadata = {
  title: 'Mentions légales — Klasso',
  description: "Informations légales sur l'éditeur du service Klasso.",
  // The same French text under every language: one address for search engines.
  alternates: { canonical: '/fr/legal/legal-notice' },
};

export default function LegalNoticePage({ params: { locale } }: { params: { locale: Locale } }) {
  setRequestLocale(locale);
  return <LegalDocument doc={LEGAL_NOTICE} />;
}
