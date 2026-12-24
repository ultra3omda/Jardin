'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { DirectionOnly } from '@/components/students/direction-only';
import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/use-auth-store';

interface Props {
  title: string;
  intro: string;
  /** The main button of the page. */
  action?: ReactNode;
  children: ReactNode;
}

/** A page about what families owe: nobody but the direction may read it, or asks for its data. */
export function FeePage({ title, intro, action, children }: Props) {
  const t = useTranslations('fees');
  const isDirection = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={intro} actions={isDirection && action} />
      <DirectionOnly refusal={t('onlySchool')}>{children}</DirectionOnly>
    </div>
  );
}
