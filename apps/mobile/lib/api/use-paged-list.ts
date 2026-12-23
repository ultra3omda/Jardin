import { keepPreviousData, useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { fetchPage, type Filters } from './list-page';
import { LIVE_DATA_STALE_MS } from './live-data';

const PAGE_SIZE = 25;

/** Long enough for a word: the phones of a school share their quota of calls. */
const SEARCH_PAUSE_MS = 400;

const NO_FILTER: Filters = {};

export interface PagedList<T> {
  /** The entries loaded so far. */
  items: T[];
  /** Entries over all the pages. */
  total: number;
  /** The text of the search field. */
  typed: string;
  onType: (text: string) => void;
  /** The search that the list answers to; empty when it shows everything. */
  search: string;
  isLoading: boolean;
  isError: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  /** The next entries were asked for and did not come. */
  isMoreMissing: boolean;
  loadMore: () => void;
  refetch: () => Promise<unknown>;
}

/** A text once the person has stopped typing it. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const pause = setTimeout(() => setSettled(text), SEARCH_PAUSE_MS);
    return () => clearTimeout(pause);
  }, [text]);
  return settled;
}

/**
 * A long list of the API, a page more on demand, with its search: no entry is out
 * of reach. `key` is the key of the whole list; invalidate it after a change.
 */
export function usePagedList<T extends { id: string }>(
  key: QueryKey,
  path: string,
  filters = NO_FILTER,
): PagedList<T> {
  const [typed, setTyped] = useState('');
  const wanted = useSettled(typed.trim());
  const { data, ...query } = useInfiniteQuery({
    queryKey: [...key, 'pages', wanted, filters],
    queryFn: async ({ pageParam: page }) => ({
      ...(await fetchPage<T>(path, { page, pageSize: PAGE_SIZE, search: wanted, filters })),
      search: wanted,
    }),
    initialPageParam: 1,
    getNextPageParam: ({ total }, pages) =>
      pages.length * PAGE_SIZE < total ? pages.length + 1 : null,
    placeholderData: keepPreviousData,
    staleTime: LIVE_DATA_STALE_MS,
  });

  // An entry added meanwhile pushes the last one of a page onto the next.
  const items = useMemo(() => {
    const loaded = data?.pages.flatMap((page) => page.items) ?? [];
    return [...new Map(loaded.map((item) => [item.id, item])).values()];
  }, [data]);
  const latest = data?.pages.at(-1);

  return {
    items,
    total: latest?.total ?? 0,
    typed,
    onType: setTyped,
    search: latest?.search ?? '',
    isLoading: query.isPending,
    isError: query.isLoadingError,
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    isMoreMissing: query.isFetchNextPageError,
    loadMore: () => void query.fetchNextPage(),
    refetch: query.refetch,
  };
}
