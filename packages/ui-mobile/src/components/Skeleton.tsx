// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX } from '@ecole-saas/shared';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  View,
  type DimensionValue,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { semantic } from '../tokens/colors';

type Shape = 'line' | 'block' | 'circle' | 'pill';

interface SkeletonProps {
  /** Width — number (dp) or percentage string. Defaults to full width. */
  width?: DimensionValue;
  /** Height in dp. */
  height?: number;
  /** What it stands for: a line of text, a card, a photo, a chip. Gives the corners. */
  shape?: Shape;
  /** Corner radius in dp, when no shape fits. */
  radius?: number;
  style?: ViewStyle;
}

const RADIUS_OF: Record<Shape, number> = {
  line: RADIUS_PX.mark,
  block: RADIUS_PX.container,
  circle: RADIUS_PX.pill,
  pill: RADIUS_PX.pill,
};

/** One pass of the gleam (MASTER.md § 8). */
const PERIOD_MS = 1200;
/** Share of the width that the gleam covers. */
const GLEAM = 0.4;
/** A browser has no native driver, and says so at each animation. */
const onTheNativeSide = () => Platform.OS !== 'web';

/** From 0 to 1 again and again, while there is something to move. */
function usePasses(isMoving: boolean): Animated.Value {
  const pass = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isMoving) return undefined;
    const loop = Animated.loop(
      Animated.timing(pass, {
        toValue: 1,
        duration: PERIOD_MS,
        easing: Easing.linear,
        useNativeDriver: onTheNativeSide(),
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [isMoving, pass]);
  return pass;
}

/**
 * The place of what is coming, at its shape: never a wheel in the middle of a page. A gleam
 * crosses it, and stops when the phone reduces animations. Show it with `useDelayedFlag`, so that
 * a short wait shows nothing. Hidden from screen readers; wrap a group in a `View` with
 * `accessibilityRole="progressbar"` if you need an announcement.
 */
export function Skeleton({
  width = '100%',
  height = 14,
  shape = 'line',
  radius,
  style,
}: SkeletonProps) {
  const isStill = useReducedMotion();
  const [span, setSpan] = useState(0);
  const pass = usePasses(!isStill && span > 0);
  const measure = (event: LayoutChangeEvent) => setSpan(event.nativeEvent.layout.width);
  const gleam = span * GLEAM;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={measure}
      style={{
        width,
        height,
        borderRadius: radius ?? RADIUS_OF[shape],
        backgroundColor: semantic.sunken,
        overflow: 'hidden',
        ...style,
      }}
    >
      {isStill || span === 0 ? null : (
        <Animated.View
          style={{
            width: gleam,
            height: '100%',
            backgroundColor: semantic.page,
            transform: [
              { translateX: pass.interpolate({ inputRange: [0, 1], outputRange: [-gleam, span] }) },
            ],
          }}
        />
      )}
    </View>
  );
}
