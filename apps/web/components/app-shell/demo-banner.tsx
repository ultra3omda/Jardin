'use client';

import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The schools that the API writes again every night, and no other: the text must be true. */
export const DEMO_SCHOOLS = ['demo-ecole', 'demo-maternelle'];

/** On every page of a demo school: other visitors write there, and it is erased at night. */
export function DemoBanner() {
  const t = useTranslations('demo');
  const slug = useAuthStore((s) => s.tenant?.slug);
  if (!slug || !DEMO_SCHOOLS.includes(slug)) return null;

  return (
    <aside
      aria-label={t('schoolLabel')}
      className="flex items-start gap-2 bg-ambre-50 px-4 py-2 text-sm text-ink-700 sm:px-6 print:hidden"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-ambre-600" aria-hidden="true" />
      <p>{t('notice')}</p>
    </aside>
  );
}
