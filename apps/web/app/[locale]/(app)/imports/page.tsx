'use client';

import { useTranslations } from 'next-intl';

import { PageHeader } from '@/components/ui/page-header';

import { ImportsClient } from './imports-client';

export default function ImportsPage() {
  const t = useTranslations('imports');
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t('title')} description={t('intro')} />
      <ImportsClient />
    </div>
  );
}
