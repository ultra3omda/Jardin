// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { ActivityIndicator, View, type PressableProps, type ViewStyle } from 'react-native';
import { useTheme, type Theme } from '../theme';
import { semantic, statusColors } from '../tokens/colors';
import { darken, readableOn } from '../tokens/contrast';
import { Tap } from './Tap';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: Variant;
  /** What it sent is on its way: it keeps its width, turns, and no longer answers. */
  loading?: boolean;
}

interface Look {
  background: string;
  border: string;
  text: string;
}

const NONE = 'transparent';
/** How much darker a red button gets under the finger, as the action colour does. */
const PRESSED_DANGER = 0.2;

/** At rest, then under the finger: darker, never paler. */
function looksOf(variant: Variant, theme: Theme): [rest: Look, pressed: Look] {
  switch (variant) {
    case 'primary': {
      const rest = { background: theme.primary, border: NONE, text: theme.onPrimary };
      const dark = theme.primaryDark;
      return [rest, { background: dark, border: NONE, text: readableOn(dark) }];
    }
    case 'danger': {
      const { solid, onSolid } = statusColors.negative;
      const rest = { background: solid, border: NONE, text: onSolid };
      return [rest, { ...rest, background: darken(solid, PRESSED_DANGER) }];
    }
    case 'secondary': {
      const rest = { background: semantic.card, border: semantic.control, text: semantic.text };
      return [rest, { ...rest, background: semantic.sunken }];
    }
    case 'ghost': {
      const rest = { background: NONE, border: NONE, text: theme.primaryText };
      return [rest, { ...rest, background: theme.primaryTint }];
    }
  }
}

/** What cannot be pressed says so by its colour, never by fading. */
const INACTIVE: Look = { background: semantic.sunken, border: NONE, text: semantic.textDisabled };

const SHAPE: ViewStyle = {
  minHeight: TOUCH_TARGET_PX.mobile,
  borderWidth: 1,
  borderRadius: RADIUS_PX.control,
  paddingVertical: 11,
  paddingHorizontal: 16,
  alignItems: 'center',
  justifyContent: 'center',
};

const OVER_THE_LABEL: ViewStyle = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  end: 0,
  alignItems: 'center',
  justifyContent: 'center',
};

/**
 * The button of every action. `primary` is filled with the colour of the school: one per screen,
 * the action that is expected. `secondary` is outlined, `ghost` is a bare text, `danger` removes.
 */
export function Button({ label, variant = 'primary', loading, disabled, ...rest }: ButtonProps) {
  const theme = useTheme();
  const [atRest, pressedLook] = looksOf(variant, theme);
  const lookOf = (pressed: boolean) =>
    disabled && !loading ? INACTIVE : pressed ? pressedLook : atRest;

  return (
    <Tap
      // `aria-busy` rather than `accessibilityState`, which the web build ignores.
      aria-busy={!!loading}
      {...rest}
      disabled={disabled || loading}
      tint="none"
      style={({ pressed }) => {
        const { background, border } = lookOf(pressed);
        return [SHAPE, { backgroundColor: background, borderColor: border }];
      }}
    >
      {({ pressed }) => (
        <>
          {/* The label stays where it is, unseen, so that the button keeps its width. */}
          <Text
            variant="button"
            style={{ color: loading ? NONE : lookOf(pressed).text, textAlign: 'center' }}
          >
            {label}
          </Text>
          {loading ? (
            <View style={OVER_THE_LABEL}>
              <ActivityIndicator size="small" color={atRest.text} />
            </View>
          ) : null}
        </>
      )}
    </Tap>
  );
}
