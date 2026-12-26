import { Ionicons } from '@expo/vector-icons';
import { View, type StyleProp, type TextStyle } from 'react-native';
import { useIsRtl } from '../lib/direction';
import { toneColor, type Tone } from '../lib/tones';
import { useTheme } from '../theme';
import { DIRECTIONAL, ICON_GLYPHS, type Glyph, type IconName } from './icon-glyphs';

export type { IconName } from './icon-glyphs';

/** In a line of text, and in a round button. */
export const ICON_SIZE = { text: 20, button: 24 } as const;

/** A screen reader skips a drawing that only repeats the word next to it. */
const UNSEEN = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
} as const;

const TURNED_OVER: TextStyle = { transform: [{ scaleX: -1 }] };

interface DrawingProps {
  /** 20 next to a text, 24 in a round button. */
  size?: number;
  /** What the colour says; `color` wins when both are given. */
  tone?: Tone;
  color?: string;
  /** Says what the icon means when no word stands next to it. Without it, it is not read out. */
  label?: string;
  style?: StyleProp<TextStyle>;
}

export interface IconProps extends DrawingProps {
  name: IconName;
}

/** The one place of the app that draws an icon: screens name a meaning, never a font. */
export function Icon({ name, style, ...drawing }: IconProps) {
  const isTurned = useIsRtl() && DIRECTIONAL.includes(name);
  return (
    <Drawing
      glyph={ICON_GLYPHS[name]}
      style={isTurned ? [TURNED_OVER, style] : style}
      {...drawing}
    />
  );
}

/**
 * For the components whose `icon` prop still takes the name of a drawing of the font (EmptyState,
 * Fab, KpiCard). Not exported by the package: a converted screen gives an `IconName`.
 */
export function LegacyIcon({ glyph, ...drawing }: DrawingProps & { glyph: Glyph }) {
  return <Drawing glyph={glyph} {...drawing} />;
}

function Drawing({
  glyph,
  size = ICON_SIZE.text,
  tone = 'default',
  color,
  label,
  style,
}: DrawingProps & { glyph: Glyph }) {
  const theme = useTheme();
  const drawn = (
    <Ionicons
      {...UNSEEN}
      name={glyph}
      size={size}
      color={color ?? toneColor(tone, theme)}
      style={style}
    />
  );
  if (!label) return drawn;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      {drawn}
    </View>
  );
}
