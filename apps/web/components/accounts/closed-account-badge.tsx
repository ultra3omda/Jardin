'use client';

import { useTranslations } from 'next-intl';

/** Beside the name of somebody who can no longer sign in. */
export function ClosedAccountBadge() {
  const t = useTranslations('accounts');
  return (
    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      {t('closed')}
    </span>
  );
}
