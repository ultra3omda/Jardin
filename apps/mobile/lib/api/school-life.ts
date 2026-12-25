import { useQuery } from '@tanstack/react-query';
import { fetchJournal, JOURNAL_KEY } from './journal';
import { LIVE_DATA_STALE_MS } from './live-data';

/** As many as the card shows. */
const LATEST = 3;

/** The latest entries of the journal, for the card of the parents' home. */
export function useJournal() {
  return useQuery({
    queryKey: [...JOURNAL_KEY, 'latest'],
    queryFn: () => fetchJournal({}, 1, LATEST),
    staleTime: LIVE_DATA_STALE_MS,
  });
}
