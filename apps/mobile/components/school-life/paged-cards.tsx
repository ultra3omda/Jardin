import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { Fragment, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, radius } from '@klasso/ui-mobile';
import { NextPage } from '@/components/ui/next-page';

interface PagedCardsProps<T> {
  list: UseInfiniteQueryResult<{ items: T[]; total: number }>;
  keyOf: (item: T) => string;
  children: (item: T) => ReactNode;
  /** What to say when the first page could not be loaded. */
  failure: string;
  empty: ComponentProps<typeof EmptyState>;
  /** Names what comes after the last card: "Voir les devoirs précédents". */
  nextLabel: string;
}

const PLACEHOLDERS = [0, 1, 2, 3];

/** The cards of a list that comes by pages, and what stands for them until there are some. */
export function PagedCards<T>({
  list,
  keyOf,
  children,
  failure,
  empty,
  nextLabel,
}: PagedCardsProps<T>) {
  const { t } = useTranslation();
  if (list.isLoading) {
    return (
      <View
        style={{ gap: 10 }}
        accessibilityRole="progressbar"
        accessibilityLabel={t('common.loading')}
      >
        {PLACEHOLDERS.map((placeholder) => (
          <Skeleton key={placeholder} height={96} radius={radius.lg} />
        ))}
      </View>
    );
  }
  if (!list.data) return <ErrorState message={failure} onRetry={() => void list.refetch()} />;
  if (list.data.items.length === 0) return <EmptyState {...empty} />;
  return (
    <View>
      {list.data.items.map((item) => (
        <Fragment key={keyOf(item)}>{children(item)}</Fragment>
      ))}
      <NextPage label={nextLabel} list={list} />
    </View>
  );
}
