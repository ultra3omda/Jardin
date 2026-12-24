import { QueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/lib/auth/use-auth-store';

const STALE_TIME = 30_000;

/**
 * Data loaded by the back-office, kept while the person moves between pages.
 *
 * `networkMode: 'always'`: without a network, a call would otherwise be put on hold without a
 * word, a button turning for ever. It fails at once and says so; what could not be read is read
 * again when the network is back.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_TIME,
      retry: 1,
      networkMode: 'always',
      refetchOnReconnect: true,
    },
    mutations: { networkMode: 'always' },
  },
});

// What one person has loaded is never shown to the next one in the same tab.
useAuthStore.subscribe(({ user }, { user: previous }) => {
  if (previous && previous.id !== user?.id) queryClient.clear();
});
