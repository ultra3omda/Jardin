import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { CanteenMenu } from '@/lib/api/canteen';
import { dayName } from './day-name';
import { MenuContents } from './menu-contents';

/** The menu of a day, for the staff and for parents. */
export function MenuCard({ menu }: { menu: CanteenMenu }) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.paper[100],
        marginBottom: 10,
      }}
    >
      <Text
        style={{
          fontSize: 14,
          fontWeight: '700',
          color: colors.ink[900],
          marginBottom: 4,
          textTransform: 'capitalize',
        }}
      >
        {dayName(menu.date)}
      </Text>
      <MenuContents menu={menu} />
    </View>
  );
}
