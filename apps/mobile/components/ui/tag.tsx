import { RADIUS_PX } from '@ecole-saas/shared';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, Text, semantic, type IconName } from '@klasso/ui-mobile';

interface TagProps {
  label: string;
  /** What the category is, drawn before its word. */
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}

const ICON_SIZE = 14;

const PLACE: ViewStyle = {
  alignSelf: 'flex-start',
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  paddingHorizontal: 8,
  paddingVertical: 4,
  borderRadius: RADIUS_PX.mark,
  backgroundColor: semantic.sunken,
};

/**
 * A category: an icon and a word on the sunken paper, never a colour (MASTER.md § 4.3). A diet,
 * a kind of contract, the sort of a drill are categories; a state is a `StatusChip`.
 */
export function Tag({ label, icon, style }: TagProps) {
  return (
    <View style={[PLACE, style]}>
      {icon ? <Icon name={icon} size={ICON_SIZE} tone="muted" /> : null}
      <Text variant="chip" tone="muted">
        {label}
      </Text>
    </View>
  );
}
