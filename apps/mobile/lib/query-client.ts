import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/client';

const MAX_RETRIES = 2;

/** A 4xx is an answer: asking again only adds load on the address the whole school shares. */
function shouldRetry(failureCount: number, error: Error): boolean {
  const isAnswer = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !isAnswer && failureCount < MAX_RETRIES;
}

/**
 * Single app-wide QueryClient, exported as a module so non-React code (the
 * auth store) can wipe it when the signed-in identity changes. Query keys are
 * tenant-agnostic (['dashboard','overview'], …), so without this wipe a user
 * switching accounts (e.g. demo École → demo Jardin d'enfants) would be served
 * the PREVIOUS tenant's cached data for up to `staleTime`.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, staleTime: 5 * 60 * 1000 },
  },
});
