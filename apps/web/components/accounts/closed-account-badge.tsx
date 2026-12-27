'use client';

import { useTranslations } from 'next-intl';

import { StatusChip } from '@/components/ui/status-chip';

/** Beside the name of somebody who can no longer sign in: an account without follow-up. */
export function ClosedAccountBadge() {
  const t = useTranslations('accounts');
  return <StatusChip role="neutral">{t('closed')}</StatusChip>;
}
