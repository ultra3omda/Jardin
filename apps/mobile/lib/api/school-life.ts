import { useQuery } from '@tanstack/react-query';
import { fetchApi } from './client';
import { JOURNAL_KEY, type JournalPage } from './journal';
import { LIVE_DATA_STALE_MS } from './live-data';

/** The latest days of the journal, for the card of the parents' home. */
export function useJournal() {
  return useQuery({
    queryKey: JOURNAL_KEY,
    queryFn: () => fetchApi<JournalPage>('/api/journal'),
    staleTime: LIVE_DATA_STALE_MS,
  });
}
