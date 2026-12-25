import { MutationCache, QueryClient, focusManager, type QueryKey } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';
import { ApiError } from '@/lib/api/client';

const MAX_RETRIES = 2;

/** A 4xx is an answer: asking again only adds load on the address the whole school shares. */
export function isRefused(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

const shouldRetry = (failureCount: number, error: Error): boolean =>
  !isRefused(error) && failureCount < MAX_RETRIES;

/**
 * Single app-wide QueryClient, exported as a module so non-React code (the
 * auth store) can wipe it when the signed-in identity changes. Query keys are
 * tenant-agnostic (['dashboard','overview'], …), so without this wipe a user
 * switching accounts (e.g. demo École → demo Jardin d'enfants) would be served
 * the PREVIOUS tenant's cached data for up to `staleTime`.
 *
 * `networkMode: 'always'`: offline, the browser build would otherwise put calls
 * on hold and screens would show "nothing to display" instead of a failure.
 */
export const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      staleTime: 5 * 60 * 1000,
      networkMode: 'always',
      refetchOnReconnect: true,
    },
    mutations: { networkMode: 'always' },
  },
  mutationCache: new MutationCache({
    // The dashboard sums up everything that can be saved; it reloads when displayed.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'none' }),
  }),
});

/**
 * Data that fills a form when its screen opens. Reloading it in the background
 * could replace what the person is typing.
 */
const FORM_QUERY_KEYS: QueryKey[] = [
  ['attendance'],
  ['attendance-roster'],
  ['evaluations', 'detail'],
  ['transport-assignments'],
  ['branding'],
];

for (const queryKey of FORM_QUERY_KEYS) {
  queryClient.setQueryDefaults(queryKey, {
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    meta: { fillsForm: true },
  });
}

/**
 * Reloads what is on screen and out of date. Tabs stay mounted once visited, so
 * nothing else tells their queries that they are displayed again.
 */
export function refetchStaleQueries(): Promise<void> {
  return queryClient.refetchQueries(
    { type: 'active', stale: true, predicate: (query) => !query.meta?.fillsForm },
    { cancelRefetch: false },
  );
}

// TanStack Query watches the browser window by itself; a phone has none.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (state) => {
      setFocused(state === 'active');
    });
    return () => subscription.remove();
  });
}
