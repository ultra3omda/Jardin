'use client';

import { useTranslations } from 'next-intl';

import { StatusChip } from '@/components/ui/status-chip';

export type DomainStatus = 'PROVISIONING' | 'ACTIVE' | 'FAILED' | 'NONE';

/** Where the address that belongs to a school alone stands: a shape, a word and a colour. */
export function DomainStatusBadge({ status }: { status: DomainStatus }) {
  const t = useTranslations('platform.address.states');
  return (
    <StatusChip domain="domain" value={status}>
      {t(status)}
    </StatusChip>
  );
}
