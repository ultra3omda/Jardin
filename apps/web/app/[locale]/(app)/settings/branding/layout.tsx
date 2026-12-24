'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { SchoolOnly } from '@/components/admin/school-only';

export default function BrandingLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('settings.look');
  return <SchoolOnly title={t('title')}>{children}</SchoolOnly>;
}
