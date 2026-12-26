'use client';

import { FileQuestion } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { ApiError } from '@/lib/api/api-error';

const NOT_FOUND = 404;

interface Props {
  /** Why it is not there; nothing when it is simply not one of theirs. */
  error?: unknown;
  listHref: string;
  onRetry: () => void;
}

/** Instead of an invoice: there is none, or it did not load. */
export function InvoiceMissing({ error, listHref, onRetry }: Props) {
  const t = useTranslations('invoices');
  const isUnknown = !error || (error instanceof ApiError && error.status === NOT_FOUND);
  if (!isUnknown) return <ErrorRetry message={t('oneNotLoaded')} onRetry={onRetry} />;
  return (
    <EmptyState
      icon={<FileQuestion className="h-8 w-8" />}
      title={t('notFound')}
      description={t('notFoundText')}
      action={{ label: t('backToList'), href: listHref }}
    />
  );
}
