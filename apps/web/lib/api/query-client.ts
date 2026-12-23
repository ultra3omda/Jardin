import { QueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/lib/auth/use-auth-store';

const STALE_TIME = 30_000;

/** Data loaded by the back-office, kept while the person moves between pages. */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: STALE_TIME, retry: 1 } },
});

// What one person has loaded is never shown to the next one in the same tab.
useAuthStore.subscribe(({ user }, { user: previous }) => {
  if (previous && previous.id !== user?.id) queryClient.clear();
});
