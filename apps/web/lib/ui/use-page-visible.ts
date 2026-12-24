'use client';

import { useSyncExternalStore } from 'react';

/** Whether somebody can be looking at the page: its tab is in front, on a computer in use. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    whenItChanges,
    () => document.visibilityState === 'visible',
    () => true,
  );
}

function whenItChanges(tell: () => void): () => void {
  document.addEventListener('visibilitychange', tell);
  return () => document.removeEventListener('visibilitychange', tell);
}
