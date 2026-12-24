'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { SchoolOnly } from '@/components/admin/school-only';

export default function EstablishmentLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('settings.school');
  return <SchoolOnly title={t('title')}>{children}</SchoolOnly>;
}
