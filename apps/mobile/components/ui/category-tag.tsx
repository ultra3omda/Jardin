import { RADIUS_PX } from '@ecole-saas/shared';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, Text, semantic, type IconName } from '@klasso/ui-mobile';

interface CategoryTagProps {
  icon: IconName;
  /** The category in full words, in the language of the reader. */
  label: string;
  style?: StyleProp<ViewStyle>;
}

const SHAPE_SIZE = 14;

const TAG: ViewStyle = {
  alignSelf: 'flex-start',
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  paddingStart: 8,
  paddingEnd: 10,
  paddingVertical: 4,
  borderRadius: RADIUS_PX.pill,
  backgroundColor: semantic.sunken,
};

/**
 * A category is not a status (MASTER.md § 4.3): the kind of an activity, the domain of an
 * observation are an icon and a word on the sunken paper, without a colour of their own.
 */
export function CategoryTag({ icon, label, style }: CategoryTagProps) {
  return (
    <View style={[TAG, style]}>
      <Icon name={icon} size={SHAPE_SIZE} tone="muted" />
      <Text variant="chip" tone="muted">
        {label}
      </Text>
    </View>
  );
}
