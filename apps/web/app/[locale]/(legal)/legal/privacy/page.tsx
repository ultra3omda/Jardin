import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';

import { LegalDocument } from '@/components/legal/legal-document';
import type { Locale } from '@/i18n';
import { PRIVACY } from '@/lib/legal/content';

export const metadata: Metadata = {
  title: 'Politique de confidentialité — Klasso',
  description: 'Comment Klasso protège les données personnelles, y compris celles des mineurs.',
  // The same French text under every language: one address for search engines.
  alternates: { canonical: '/fr/legal/privacy' },
};

export default function PrivacyPage({ params: { locale } }: { params: { locale: Locale } }) {
  setRequestLocale(locale);
  return <LegalDocument doc={PRIVACY} />;
}
