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
  /**
   * The head holds nothing but the button that fills the list, the same as `emptyAction`: an
   * empty list then shows it once, under its sentence, and the head waits for the list before it
   * shows it. Left out, the head always keeps what it was given: a filter, a choice of year.
   */
  hidesActionWhenEmpty?: boolean;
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
  hidesActionWhenEmpty = false,
  skeletonCols = 4,
  children,
}: ResourceListPageProps) {
  const { isWaiting, isSkeletonShown } = useWait(isLoading);
  // One filled button on the screen: an empty list shows the one that fills it, under its
  // sentence, and the head then has none. Until the list is known the head waits, so that no
  // button goes away under the pointer. Only for a page that says its head holds nothing else.
  const isListShown = !isWaiting && (isError || !isEmpty || isSearching);
  const fillsItself = hidesActionWhenEmpty && Boolean(emptyAction) && !isListShown;
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={fillsItself ? undefined : action}
      />

      {isWaiting ? (
        <Wait isSkeletonShown={isSkeletonShown} cols={skeletonCols} />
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
 * How a wait is shown (design-system/klasso/MASTER.md § 8.5): a skeleton only appears once the
 * wait has lasted long enough to be seen, and one that has appeared stays long enough to be
 * read as one. A quick answer shows none; meanwhile the page still says that it is busy.
 */
function useWait(isLoading: boolean): { isWaiting: boolean; isSkeletonShown: boolean } {
  const isSkeletonShown = useDelayedFlag(isLoading);
  return { isWaiting: isLoading || isSkeletonShown, isSkeletonShown };
}

interface WaitProps {
  isSkeletonShown: boolean;
  cols?: number;
  rows?: number;
}

function Wait({ isSkeletonShown, cols = 4, rows = 5 }: WaitProps) {
  const t = useTranslations('common');
  if (isSkeletonShown) return <TableSkeleton rows={rows} cols={cols} />;
  return <div role="status" aria-busy="true" aria-label={t('loadingData')} />;
}

interface WaitingListProps extends Omit<WaitProps, 'isSkeletonShown'> {
  isLoading: boolean;
  /** What is shown once the wait is over. */
  children: ReactNode;
}

/**
 * What a page shows in place of a list that is on its way, then the list. It stays mounted
 * around the list, so that it knows how long its skeleton has been there.
 *
 *   <WaitingList isLoading={meals.isLoading} cols={3}>
 *     <MealsTable … />
 *   </WaitingList>
 */
export function WaitingList({ isLoading, children, ...shape }: WaitingListProps) {
  const { isWaiting, isSkeletonShown } = useWait(isLoading);
  if (isWaiting) return <Wait isSkeletonShown={isSkeletonShown} {...shape} />;
  return <>{children}</>;
}
