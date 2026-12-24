'use client';

import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** How long a person stops typing before the list answers. */
const PAUSE_MS = 300;

/**
 * One page of a long list with filters, both answered by the API. What is asked
 * only follows the filters once nobody types any more, and a new question starts
 * at its first page. `filters` must stay the same object until one of them changes.
 */
export function useFilteredList<Filters, Page>(
  key: QueryKey,
  filters: Filters,
  fetchPage: (token: string, query: Filters & { page: number }) => Promise<Page>,
) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { asked, page, onPage } = useAsked(filters);
  const { data, isPlaceholderData, isLoadingError, refetch } = useQuery({
    queryKey: [...key, asked, page],
    queryFn: () => fetchPage(requireToken(accessToken), { ...asked, page }),
    enabled: !!accessToken,
    placeholderData: keepPreviousData,
  });
  return {
    data,
    /** The filters that `data` answers to, or is about to. */
    asked,
    page,
    onPage,
    /** What is on screen is the previous answer, until the one asked for arrives. */
    isStale: isPlaceholderData,
    /** There is nothing to show: a refresh that fails later leaves the list as it was. */
    isError: isLoadingError,
    refetch: () => void refetch(),
  };
}

function useAsked<Filters>(filters: Filters) {
  const [asked, setAsked] = useState(() => filters);
  const [turned, setTurned] = useState({ asked, page: 1 });

  useEffect(() => {
    if (filters === asked) return undefined;
    const pause = setTimeout(() => setAsked(() => filters), PAUSE_MS);
    return () => clearTimeout(pause);
  }, [filters, asked]);

  return {
    asked,
    page: turned.asked === asked ? turned.page : 1,
    onPage: (page: number) => setTurned({ asked, page }),
  };
}
