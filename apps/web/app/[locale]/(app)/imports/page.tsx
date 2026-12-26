'use client';

import { useTranslations } from 'next-intl';

import { PageHeader } from '@/components/ui/page-header';
import { cn } from '@/lib/utils';

import { SETTINGS_COLUMN } from '../settings/_components/settings-section';

import { ImportsClient } from './imports-client';

export default function ImportsPage() {
  const t = useTranslations('imports');
  return (
    <div className={cn(SETTINGS_COLUMN, 'space-y-6')}>
      <PageHeader title={t('title')} description={t('intro')} />
      <ImportsClient />
    </div>
  );
}
