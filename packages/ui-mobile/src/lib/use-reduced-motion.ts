import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** What the phone answered last: the next component knows it at its first drawing. */
let lastKnown = false;

/**
 * Whether the person asked the phone to reduce animations. Then nothing moves any more:
 * fades fall to nothing and the shimmer of a skeleton stops (MASTER.md § 8).
 */
export function useReducedMotion(): boolean {
  const [isReduced, setReduced] = useState(lastKnown);

  useEffect(() => {
    let isMounted = true;
    const note = (isEnabled: boolean) => {
      lastKnown = isEnabled;
      if (isMounted) setReduced(isEnabled);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(note)
      // A phone that cannot answer moves as usual.
      .catch(() => undefined);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', note);
    return () => {
      isMounted = false;
      listener.remove();
    };
  }, []);

  return isReduced;
}
