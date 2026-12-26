import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { useIsRtl } from '../lib/direction';
import { toneColor, type Tone } from '../lib/tones';
import { useTheme } from '../theme';
import { DIRECTIONAL, ICON_DRAWINGS, type IconName } from './icon-drawings';

export type { IconName } from './icon-drawings';

/** In a line of text, and in a round button. */
export const ICON_SIZE = { text: 20, button: 24 } as const;

/** The line of every icon, on the grid of 24 where Lucide draws: the one of the website. */
export const ICON_STROKE = 2;

/** A screen reader skips a drawing that only repeats the word next to it. */
const UNSEEN_ON_A_PHONE = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
} as const;

/** A browser knows this one alone: the others would be written on the page as they are. */
const UNSEEN_IN_A_BROWSER = { 'aria-hidden': true } as const;

const TURNED_OVER: ViewStyle = { transform: [{ scaleX: -1 }] };

export interface IconProps {
  name: IconName;
  /** 20 next to a text, 24 in a round button. */
  size?: number;
  /** What the colour says; `color` wins when both are given. */
  tone?: Tone;
  color?: string;
  /** Says what the icon means when no word stands next to it. Without it, it is not read out. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/** The one place of the app that draws an icon: screens name a meaning, never a library. */
export function Icon({
  name,
  size = ICON_SIZE.text,
  tone = 'default',
  color,
  label,
  style,
}: IconProps) {
  const theme = useTheme();
  const isTurned = useIsRtl() && DIRECTIONAL.includes(name);
  const Drawing = ICON_DRAWINGS[name];
  const drawn = (
    <Drawing
      {...(Platform.OS === 'web' ? UNSEEN_IN_A_BROWSER : UNSEEN_ON_A_PHONE)}
      size={size}
      color={color ?? toneColor(tone, theme)}
      strokeWidth={ICON_STROKE}
      style={isTurned ? [TURNED_OVER, style] : style}
    />
  );
  if (!label) return drawn;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      {drawn}
    </View>
  );
}
