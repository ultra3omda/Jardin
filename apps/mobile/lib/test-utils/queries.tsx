import { QueryClientProvider } from '@tanstack/react-query';
import type { JSX } from 'react';
import { queryClient } from '@/lib/query-client';

const defaults = queryClient.getDefaultOptions();

// A finished mutation is kept for five minutes: its timer would keep Jest alive.
queryClient.setDefaultOptions({
  ...defaults,
  mutations: { ...defaults.mutations, gcTime: Infinity },
});

/** The app's own query client: same retries, freshness and invalidations as on the phone. */
export function WithQueries({ children }: { children: JSX.Element }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
