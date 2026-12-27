import { useMemo, useSyncExternalStore } from 'react';

/**
 * Stands for `next/navigation` where a screen reads the address, which needs a mounted Next.js
 * router. It follows the address of the test as Next.js does, `history.replaceState` included:
 *
 *   vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));
 *   goTo('/hr?tab=leaves');
 */
const listeners = new Set<() => void>();
const replaceState = window.history.replaceState.bind(window.history);
window.history.replaceState = (...change) => {
  replaceState(...change);
  listeners.forEach((listener) => listener());
};

/** The browser is on this page of the site. */
export const goTo = (address: string): void => window.history.replaceState(null, '', address);

function listen(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSearchParams(): URLSearchParams {
  const query = useSyncExternalStore(listen, () => window.location.search);
  return useMemo(() => new URLSearchParams(query), [query]);
}

export const usePathname = (): string =>
  useSyncExternalStore(listen, () => window.location.pathname);
