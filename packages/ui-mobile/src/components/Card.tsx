// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX } from '@ecole-saas/shared';
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { Haptic } from '../lib/haptics';
import { semantic } from '../tokens/colors';
import { Tap } from './Tap';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Optional accent bar at the start of the card (e.g. per class/level). */
  accent?: string;
  /** Makes the whole card a row to press: it opens what it shows. */
  onPress?: () => void;
  /** What a screen reader calls the row; without it, it reads what the card holds. */
  accessibilityLabel?: string;
  /** `link` when the row leads to another page. */
  accessibilityRole?: 'button' | 'link';
  /** The pulse of a row whose press changes a state. A row that opens a screen has none. */
  feedback?: Haptic;
}

const CARD_PADDING = 16;
const ACCENT_WIDTH = 4;

/** What is laid on the paper has no shadow: a hairline is enough (MASTER.md § 6). */
const FLAT: ViewStyle = {
  backgroundColor: semantic.card,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
  padding: CARD_PADDING,
};

/** An object that can be opened or acted on. A title, a paragraph, figures go on the paper. */
export function Card({ children, style, accent, onPress, ...row }: CardProps) {
  const look = [
    FLAT,
    accent ? { borderStartWidth: ACCENT_WIDTH, borderStartColor: accent } : null,
    style,
  ];
  if (!onPress) return <View style={look}>{children}</View>;
  return (
    <Tap onPress={onPress} style={look} {...row}>
      {children}
    </Tap>
  );
}
