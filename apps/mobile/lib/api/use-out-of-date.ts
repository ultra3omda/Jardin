import {
  notifyManager,
  useIsFetching,
  useQueryClient,
  type Query,
  type QueryCache,
} from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { isRefused } from '@/lib/query-client';

/**
 * Read before, and kept since; the last time it was asked for, it did not come. The pages of the
 * other tabs are among them: a refusal there says nothing of the one displayed, no network does.
 */
const OUT_OF_DATE = {
  type: 'active',
  predicate: ({ state, meta }: Query) =>
    state.status === 'error' &&
    state.data !== undefined &&
    !isRefused(state.error) &&
    !meta?.isBackground,
} as const;

/** When the oldest of them was read. */
function oldestOf(cache: QueryCache): number | null {
  const moments = cache.findAll(OUT_OF_DATE).map(({ state }) => state.dataUpdatedAt);
  return moments.length > 0 ? Math.min(...moments) : null;
}

/**
 * What the app goes on showing although it could not be read again. A count that is read in the
 * background, such as the one of the tabs, does not matter here: `meta: { isBackground: true }`.
 */
export function useOutOfDate() {
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const since = useSyncExternalStore(
    useCallback((onChange) => cache.subscribe(notifyManager.batchCalls(onChange)), [cache]),
    () => oldestOf(cache),
  );
  const isReading = useIsFetching(OUT_OF_DATE) > 0;
  return { since, isReading, readAgain: () => void client.refetchQueries(OUT_OF_DATE) };
}
