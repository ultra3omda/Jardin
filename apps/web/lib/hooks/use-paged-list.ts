'use client';

import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import type { PageRequest } from '@/lib/api/list-page';
import { useAuthStore } from '@/lib/auth/use-auth-store';

const PAGE_SIZE = 25;
/** How long a person stops typing before the search starts. */
const SEARCH_PAUSE_MS = 300;

export interface PagedList<T> {
  /** The entries of the page on screen. */
  items: T[];
  /** Entries over all the pages. */
  total: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  /** The text of the search field. */
  typed: string;
  onType: (text: string) => void;
  /** The search that the list answers to; empty when it shows everything. */
  search: string;
  isLoading: boolean;
  /** The page on screen is the previous one, until the one asked for arrives. */
  isStale: boolean;
  /** There is nothing to show: a refresh that fails later leaves the list as it was. */
  isError: boolean;
  refetch: () => void;
}

/**
 * One page of a long list, with its search, both answered by the API: no entry is
 * out of reach. `key` is the key of the whole list; invalidate it after a change.
 */
export function usePagedList<T, Answer = unknown>(
  key: QueryKey,
  fetchPage: (
    token: string,
    request: PageRequest,
  ) => Promise<Answer & { items: T[]; total: number }>,
): PagedList<T> & {
  /** The answer as it came: some say more than their entries, such as what they add up to. */
  answer: Answer | undefined;
} {
  const accessToken = useAuthStore((s) => s.accessToken);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const [page, setPage] = useState(1);
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const wanted = typed.trim();
    if (wanted === search) return undefined;
    const pause = setTimeout(() => {
      setSearch(wanted);
      setPage(1);
    }, SEARCH_PAUSE_MS);
    return () => clearTimeout(pause);
  }, [typed, search]);

  const enabled = isHydrated && !!accessToken;
  const { data, isPending, isPlaceholderData, isLoadingError, refetch } = useQuery({
    queryKey: [...key, { page, search }],
    queryFn: () =>
      fetchPage(accessToken as string, { page, pageSize: PAGE_SIZE, search: search || undefined }),
    enabled,
    placeholderData: keepPreviousData,
  });

  // The page on screen may be gone: its last entry was just removed.
  const lastPage = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  useEffect(() => {
    if (data && !isPlaceholderData && page > lastPage) setPage(lastPage);
  }, [data, isPlaceholderData, page, lastPage]);

  return {
    answer: data,
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page,
    pageSize: PAGE_SIZE,
    onPage: setPage,
    typed,
    onType: setTyped,
    search,
    isLoading: !isHydrated || (enabled && isPending),
    isStale: isPlaceholderData,
    isError: isLoadingError,
    refetch: () => void refetch(),
  };
}
