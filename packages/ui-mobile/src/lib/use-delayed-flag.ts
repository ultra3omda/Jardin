import { useEffect, useRef, useState } from 'react';

interface DelayedFlagOptions {
  /** How long a wait has to last before anything is shown. */
  delayMs?: number;
  /** How long what was shown stays, at least. */
  minMs?: number;
}

const DELAY_MS = 150;
const MIN_MS = 300;

/**
 * Whether to show a skeleton. A wait shorter than `delayMs` shows nothing; a skeleton that came
 * stays `minMs` at least: in both cases the screen does not flicker (MASTER.md § 8).
 */
export function useDelayedFlag(
  isLoading: boolean,
  { delayMs = DELAY_MS, minMs = MIN_MS }: DelayedFlagOptions = {},
): boolean {
  const [isShown, setShown] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (isLoading === isShown) return undefined;
    const wait = isLoading ? delayMs : Math.max(0, minMs - (Date.now() - shownAt.current));
    const timer = setTimeout(() => {
      if (isLoading) shownAt.current = Date.now();
      setShown(isLoading);
    }, wait);
    return () => clearTimeout(timer);
  }, [isLoading, isShown, delayMs, minMs]);

  return isShown;
}
