import { MOTION_MS } from '@ecole-saas/shared';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { useReducedMotion } from '@klasso/ui-mobile';

/** Between two lines, and how many of them arrive one after the other (MASTER.md § 8.4). */
const STAGGER_MS = 40;
const MOST_LINES = 5;
/** How far below its place a line starts. */
const RISE = 8;

/** The entrance is played once, the first time the first screen is shown, and never again. */
let hasPlayed = false;

/** For the tests: an app that has just been opened. */
export function forgetEntrance(): void {
  hasPlayed = false;
}

/**
 * The one orchestrated entrance of the app: the lines of what waits on the first screen arrive
 * one after the other. Only at the first display, and not at all when the phone reduces
 * animations: the lines are then simply there.
 */
export function Arriving({ index, children }: { index: number; children: ReactNode }) {
  const isStill = useReducedMotion();
  const isPlayed = useRef(!hasPlayed && index < MOST_LINES).current;
  const presence = useRef(new Animated.Value(isPlayed ? 0 : 1)).current;

  useEffect(() => {
    hasPlayed = true;
    if (!isPlayed) return undefined;
    if (isStill) {
      presence.setValue(1);
      return undefined;
    }
    const arrival = Animated.timing(presence, {
      toValue: 1,
      duration: MOTION_MS.reveal,
      delay: index * STAGGER_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    arrival.start();
    return () => arrival.stop();
  }, [index, isPlayed, isStill, presence]);

  if (!isPlayed || isStill) return <>{children}</>;
  const rise = presence.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] });
  return (
    <Animated.View style={{ opacity: presence, transform: [{ translateY: rise }] }}>
      {children}
    </Animated.View>
  );
}
