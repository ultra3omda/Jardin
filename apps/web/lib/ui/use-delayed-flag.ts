'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/** A wait shorter than this shows nothing (design-system/klasso/MASTER.md § 8.5). */
const DELAY_MS = 150;
/** What has appeared stays this long, or it would only flash. */
const MIN_MS = 300;

export interface DelayedFlagOptions {
  delayMs?: number;
  minMs?: number;
}

/**
 * Whether to show that something is loading. A skeleton that comes and goes within a blink is
 * worse than none: it appears only once the wait has lasted `delayMs`, and then stays `minMs`
 * at least.
 *
 *   const isSkeletonShown = useDelayedFlag(query.isLoading);
 */
export function useDelayedFlag(
  isActive: boolean,
  { delayMs = DELAY_MS, minMs = MIN_MS }: DelayedFlagOptions = {},
): boolean {
  const [isShown, setIsShown] = useState(false);
  const shownAt = useRef(0);
  /** Whether it has been on the screen since the delay ended. */
  const isSeen = useRef(false);

  // While the answer is drawn, not after: a timer that ends in between would put the skeleton
  // over what has just come.
  useLayoutEffect(() => {
    if (isActive === isShown) {
      isSeen.current = isShown;
      return undefined;
    }
    const change = () => {
      if (isActive) shownAt.current = Date.now();
      setIsShown(isActive);
    };
    const stays = isSeen.current ? shownAt.current + minMs - Date.now() : 0;
    const wait = isActive ? delayMs : stays;
    if (wait <= 0) {
      change();
      return undefined;
    }
    const timer = setTimeout(change, wait);
    return () => clearTimeout(timer);
  }, [isActive, isShown, delayMs, minMs]);

  // The delay may end just before the answer, and be drawn with it or after it. A skeleton that
  // was never seen has then nothing left to say.
  return isShown && (isActive || isSeen.current);
}
