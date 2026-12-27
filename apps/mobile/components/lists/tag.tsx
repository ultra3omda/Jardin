import { RADIUS_PX } from '@ecole-saas/shared';
import { View } from 'react-native';

import { Icon, Text, semantic, type IconName } from '@klasso/ui-mobile';

const ICON_SIZE = 14;

/**
 * A word about somebody or something that is not a status: an icon and a word on the sunken
 * paper, without a colour of its own (MASTER.md § 4.3). A status goes in a `StatusChip`.
 */
export function Tag({ icon, label }: { icon?: IconName; label: string }) {
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: RADIUS_PX.pill,
        backgroundColor: semantic.sunken,
      }}
    >
      {icon ? <Icon name={icon} size={ICON_SIZE} tone="muted" /> : null}
      <Text variant="chip">{label}</Text>
    </View>
  );
}
