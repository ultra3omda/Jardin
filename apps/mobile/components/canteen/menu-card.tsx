import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { CanteenMenu } from '@/lib/api/canteen';
import { asTitle } from '@/lib/i18n/punctuation';
import { dayName } from './day-name';
import { MenuContents } from './menu-contents';

/** The menu of a day, for parents and for the staff, who get `children` to change it. */
export function MenuCard({ menu, children }: { menu: CanteenMenu; children?: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.line,
        marginBottom: 10,
      }}
    >
      <Text
        style={{
          fontSize: 14,
          fontWeight: '700',
          color: colors.ink[900],
          marginBottom: 4,
        }}
      >
        {asTitle(dayName(menu.date))}
      </Text>
      <MenuContents menu={menu} />
      {children}
    </View>
  );
}
