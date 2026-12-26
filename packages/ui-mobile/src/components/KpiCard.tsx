// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX } from '@ecole-saas/shared';
import { View, type TextStyle, type ViewStyle } from 'react-native';
import { semantic } from '../tokens/colors';
import { Text } from './Text';

interface KpiCardProps {
  /** What is counted. */
  label: string;
  /** The figure. Empty when there is nothing to count yet: `sub` then says why. */
  value: string;
  /** What the figure is about, or why there is none. */
  sub?: string;
}

const CELL: ViewStyle = {
  flex: 1,
  backgroundColor: semantic.card,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
  padding: 16,
  gap: 4,
};

/** A figure is written in Public Sans, never in the face of the titles (MASTER.md § 5). */
const FIGURE: TextStyle = { fontSize: 24, lineHeight: 32, minHeight: 32 };

/**
 * One figure: its name, the figure in ink, and what it is about. No icon and no colour of its
 * own (MASTER.md § 12): a figure informs, it is not a status. Laid flat on the paper.
 */
export function KpiCard({ label, value, sub }: KpiCardProps) {
  return (
    <View style={CELL}>
      <Text variant="hint" tone="muted" numberOfLines={2}>
        {label}
      </Text>
      {/* Without a figure, its line stays empty and `sub` says why: the cells keep one height. */}
      <Text variant="section" style={FIGURE}>
        {value}
      </Text>
      {sub ? (
        <Text variant="hint" tone="muted">
          {sub}
        </Text>
      ) : null}
    </View>
  );
}
