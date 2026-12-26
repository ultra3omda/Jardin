'use client';

import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { ErrorRetry } from '@/components/ui/error-retry';
import { EmptyState } from '@/components/ui/empty-state';
import type { SpotName } from '@/lib/illustrations/catalogue';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';

type EmptyAction = { label: string; onClick: () => void } | { label: string; href: string };

export interface ResourceListPageProps {
  title: string;
  description?: string;
  action?: ReactNode;
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  onRetry: () => void;
  errorMessage?: string;
  emptyTitle: string;
  emptyDescription?: string;
  emptyAction?: EmptyAction;
  /** Contextual empty-state icon (defaults to a generic inbox). */
  emptyIcon?: ReactNode;
  /** The picture drawn for this list when it is empty. It takes the place of the icon. */
  emptyIllustration?: SpotName;
  /**
   * The list is empty because a search found nothing: the head keeps what it holds, the search
   * field first of all.
   */
  isSearching?: boolean;
  skeletonCols?: number;
  children: ReactNode;
}

export function ResourceListPage({
  title,
  description,
  action,
  isLoading,
  isError,
  isEmpty,
  onRetry,
  errorMessage,
  emptyTitle,
  emptyDescription,
  emptyAction,
  emptyIcon,
  emptyIllustration,
  isSearching = false,
  skeletonCols = 4,
  children,
}: ResourceListPageProps) {
  // One filled button on the screen: an empty list shows the one that fills it, under its
  // sentence, and the head then has none. Until the list is known the head waits, so that no
  // button goes away under the pointer.
  const isListShown = !isLoading && (isError || !isEmpty || isSearching);
  const fillsItself = Boolean(emptyAction) && !isListShown;
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={fillsItself ? undefined : action}
      />

      {isLoading ? (
        <WaitingList cols={skeletonCols} />
      ) : isError ? (
        <ErrorRetry message={errorMessage} onRetry={onRetry} />
      ) : isEmpty ? (
        <EmptyState
          {...(emptyIllustration
            ? { illustration: emptyIllustration }
            : { icon: emptyIcon ?? <Inbox className="h-8 w-8" aria-hidden="true" /> })}
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        children
      )}
    </div>
  );
}

/**
 * The list that is coming. Its skeleton only appears once the wait is long enough to be seen
 * (design-system/klasso/MASTER.md § 8.5): a quick answer shows none, and the page still says
 * that it is busy.
 */
export function WaitingList({ cols = 4, rows = 5 }: { cols?: number; rows?: number }) {
  const t = useTranslations('common');
  const isShown = useDelayedFlag(true);
  if (isShown) return <TableSkeleton rows={rows} cols={cols} />;
  return <div role="status" aria-busy="true" aria-label={t('loadingData')} />;
}
