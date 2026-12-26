import type { ComponentProps, JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { Button, EmptyState, ErrorState, Skeleton, Text } from '@klasso/ui-mobile';
import type { PagedList } from '@/lib/api/use-paged-list';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { Coming } from './coming';
import { SearchField } from './search-field';

/** Keeps the last entry above the floating button. */
const ROOM_FOR_BUTTON = 96;
/** A card of two or three lines, where the entries will be. */
const ENTRY_HEIGHT = 72;
const PLACEHOLDERS = [0, 1, 2];

interface SearchableListProps<T> {
  list: PagedList<T>;
  /** What is counted, with its number: "12 dossiers". */
  counted: (count: number) => string;
  /** Name of the search field; left out, the list has none. */
  searchLabel?: string;
  /** Shown while there is no entry at all. */
  empty: ComponentProps<typeof EmptyState>;
  loadError: string;
  renderItem: (item: T) => JSX.Element;
  /** What to read before the list. */
  children?: ReactNode;
}

/** A screen-long list that says how many entries there are, and gives the next ones on demand. */
export function SearchableList<T extends { id: string }>({
  list,
  counted,
  searchLabel,
  empty,
  loadError,
  renderItem,
  children,
}: SearchableListProps<T>) {
  const refreshControl = useRefreshControl(list.refetch);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => renderItem(item)}
      refreshControl={refreshControl}
      // In a browser, a list of texts alone would not be scrolled with the keyboard.
      tabIndex={0}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingBottom: ROOM_FOR_BUTTON }}
      ListHeaderComponent={
        <View style={{ gap: 8, marginBottom: 12 }}>
          {children}
          {searchLabel ? (
            <SearchField label={searchLabel} value={list.typed} onChange={list.onType} />
          ) : null}
          <ListCount list={list} counted={counted} />
        </View>
      }
      ListEmptyComponent={<NoEntry list={list} empty={empty} loadError={loadError} />}
      ListFooterComponent={<MoreEntries list={list} />}
    />
  );
}

function NoEntry<T>({
  list,
  empty,
  loadError,
}: Pick<SearchableListProps<T>, 'list' | 'empty' | 'loadError'>) {
  const { t } = useTranslation();
  if (list.isLoading) {
    return (
      <Coming label={t('common.loading')} gap={10}>
        {PLACEHOLDERS.map((placeholder) => (
          <Skeleton key={placeholder} height={ENTRY_HEIGHT} shape="block" />
        ))}
      </Coming>
    );
  }
  if (list.isError) return <ErrorState message={loadError} onRetry={() => void list.refetch()} />;
  if (list.search === '') return <EmptyState {...empty} />;
  return (
    <EmptyState
      icon="search-outline"
      title={t('common.noResultFor', { text: list.search })}
      description={t('common.checkSpelling')}
    />
  );
}

/** "25 sur 612 dossiers", or "12 dossiers" once they are all there. */
export function ListCount<T>({ list, counted }: Pick<SearchableListProps<T>, 'list' | 'counted'>) {
  const { t } = useTranslation();
  const { items, total } = list;
  if (total === 0) return null;
  return (
    <Text variant="hint" tone="muted" accessibilityLiveRegion="polite">
      {items.length < total
        ? t('common.shownOf', { shown: items.length, total: counted(total) })
        : counted(total)}
    </Text>
  );
}

/** Gives the next entries of a list; nothing once they are all there. */
export function MoreEntries<T>({ list }: { list: PagedList<T> }) {
  const { t } = useTranslation();
  if (!list.hasMore) return null;
  return (
    <View style={{ gap: 8 }}>
      {list.isMoreMissing ? (
        <Text variant="hint" tone="negative" accessibilityRole="alert">
          {t('common.moreNotLoaded')}
        </Text>
      ) : null}
      <Button
        label={t('common.showMore')}
        variant="secondary"
        loading={list.isLoadingMore}
        onPress={list.loadMore}
      />
    </View>
  );
}
