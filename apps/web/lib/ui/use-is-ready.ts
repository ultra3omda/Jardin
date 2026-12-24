import { useEffect, useState } from 'react';

/**
 * `false` until React takes over the page that the server sent. Until then a press does nothing, and
 * the browser would send a form by itself: the page would reload with everything typed in its address.
 */
export function useIsReady(): boolean {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => setIsReady(true), []);
  return isReady;
}
