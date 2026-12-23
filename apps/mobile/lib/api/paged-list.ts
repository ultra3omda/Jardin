import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';

import { fetchApi } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';

export interface Page<T> {
  items: T[];
  /** How many there are in all, whatever the page. */
  total: number;
}

export type Filters = Readonly<Record<string, string | undefined>>;

const PAGE_SIZE = 20;

export function fetchPage<T>(
  path: string,
  filters: Filters,
  page: number,
  pageSize = PAGE_SIZE,
): Promise<Page<T>> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  for (const [name, value] of Object.entries(filters)) {
    if (value) query.set(name, value);
  }
  return fetchApi(`${path}?${query}`);
}

interface ListOptions<T> {
  filters?: Filters;
  enabled?: boolean;
  /** What makes a line different from the others, when it is not its `id`. */
  idOf?: (item: T) => string;
}

/** A list of the API, twenty at a time: `fetchNextPage` adds the next ones under the first. */
export function usePagedList<T extends { id: string }>(
  key: QueryKey,
  path: string,
  { filters = {}, enabled = true, idOf = ({ id }) => id }: ListOptions<T> = {},
) {
  return useInfiniteQuery({
    queryKey: [...key, 'pages', filters],
    queryFn: ({ pageParam }) => fetchPage<T>(path, filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: ({ items, total }, pages) => {
      const received = pages.reduce((count, page) => count + page.items.length, 0);
      return items.length > 0 && received < total ? pages.length + 1 : null;
    },
    select: ({ pages }) => ({
      // A line added between two pages pushes the last one of a page onto the next.
      items: [
        ...new Map(pages.flatMap(({ items }) => items).map((item) => [idOf(item), item])).values(),
      ],
      total: pages.at(-1)?.total ?? 0,
    }),
    enabled,
    staleTime: LIVE_DATA_STALE_MS,
  });
}
