'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';

/** Says that there is no subject to choose, and where to add them. */
export function NoSubjectHint({ children }: { children: string }) {
  const t = useTranslations('subjects');
  return (
    <p className="text-sm text-muted-foreground">
      {children}{' '}
      <Link
        href={'/settings/subjects' as Route}
        className="font-medium text-primary hover:underline"
      >
        {t('complete')}
      </Link>
    </p>
  );
}
