'use client';

import {
  notifyManager,
  useIsFetching,
  useQueryClient,
  type Query,
  type QueryCache,
} from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

/**
 * Read before, and on the screen since; the last time it was asked for, it did not come. Older
 * messages that did not come do not make those on the screen any older.
 */
const OUT_OF_DATE = {
  type: 'active',
  predicate: ({ state, meta }: Query) =>
    state.status === 'error' &&
    state.data !== undefined &&
    !state.fetchMeta?.fetchMore &&
    !meta?.isBackground,
} as const;

/** When the oldest of them was read. */
function oldestOf(cache: QueryCache): number | null {
  const moments = cache.findAll(OUT_OF_DATE).map(({ state }) => state.dataUpdatedAt);
  return moments.length > 0 ? Math.min(...moments) : null;
}

/**
 * What the screen goes on showing although it could not be read again. A count that is read in
 * the background, such as the one of the bell, does not matter here: `meta: { isBackground: true }`.
 */
export function useOutOfDate() {
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const since = useSyncExternalStore(
    useCallback((onChange) => cache.subscribe(notifyManager.batchCalls(onChange)), [cache]),
    () => oldestOf(cache),
    () => null,
  );
  const isReading = useIsFetching(OUT_OF_DATE) > 0;
  return { since, isReading, readAgain: () => void client.refetchQueries(OUT_OF_DATE) };
}
