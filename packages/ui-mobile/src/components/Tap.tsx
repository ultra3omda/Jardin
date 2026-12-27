// Not in the package.json of this package: see Picker.tsx.
import { TOUCH_TARGET_PX } from '@ecole-saas/shared';
import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { haptic, type Haptic } from '../lib/haptics';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { useTheme } from '../theme';
import { semantic } from '../tokens/colors';

/** What is pressed, as its style and its children see it. */
export type TapState = Pick<PressableStateCallbackType, 'pressed'>;

export interface TapProps extends Omit<PressableProps, 'style' | 'children'> {
  children?: ReactNode | ((state: TapState) => ReactNode);
  /** As for a `Pressable`: a style, or what gives one from `{ pressed }`. */
  style?: StyleProp<ViewStyle> | ((state: TapState) => StyleProp<ViewStyle>);
  /**
   * What is painted behind while a finger is on it: the soft colour of the school (a row, a
   * link), the sunken paper (an outlined button), or nothing when the style sees to it itself.
   */
  tint?: 'action' | 'sunken' | 'none';
  /** The pulse felt when it is pressed. None by default: opening a screen does not vibrate. */
  feedback?: Haptic;
}

/** A finger needs this much, whatever is drawn: a smaller drawing gives a `hitSlop` of its own. */
const ROOM_FOR_A_FINGER: ViewStyle = {
  minWidth: TOUCH_TARGET_PX.mobile,
  minHeight: TOUCH_TARGET_PX.mobile,
};

const PRESSED_SCALE = 0.98;

/**
 * NativeWind wraps every `Pressable` of the app, and its wrapper empties a style given as a
 * function: the button is then drawn as a bare text (commit d6301a9b). This prop, which its JSX
 * reads and takes away, keeps the wrapper off.
 */
const OUTSIDE_NATIVEWIND: object = { cssInterop: false };

type Tint = NonNullable<TapProps['tint']>;

/** The colour taken under the finger, and all that changes with it. */
function usePressedLook(tint: Tint): { color: string | undefined; look: StyleProp<ViewStyle> } {
  const theme = useTheme();
  const isStill = useReducedMotion();
  const color = { action: theme.primaryTint, sunken: semantic.sunken, none: undefined }[tint];
  return {
    color,
    look: [
      color ? { backgroundColor: color } : null,
      isStill ? null : { transform: [{ scale: PRESSED_SCALE }] },
    ],
  };
}

/**
 * The one thing of the app that is pressed. It answers under the finger on an iPhone as on
 * Android (MASTER.md § 8): a tint, a slight shrink unless the phone reduces animations, and the
 * ripple of Android.
 */
export function Tap({
  children,
  style,
  tint = 'action',
  feedback,
  disabled,
  onPress,
  accessibilityRole = 'button',
  accessibilityState,
  android_ripple,
  ...rest
}: TapProps) {
  const { color, look } = usePressedLook(tint);
  const ripple = Platform.OS === 'android' && color ? { color } : null;

  function styleOf({ pressed }: TapState): StyleProp<ViewStyle> {
    const own = typeof style === 'function' ? style({ pressed }) : style;
    return [ROOM_FOR_A_FINGER, own, pressed ? look : null];
  }

  return (
    <Pressable
      {...OUTSIDE_NATIVEWIND}
      {...rest}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      android_ripple={android_ripple ?? ripple}
      onPress={(event) => {
        if (feedback) haptic(feedback);
        onPress?.(event);
      }}
      style={styleOf}
    >
      {children}
    </Pressable>
  );
}
