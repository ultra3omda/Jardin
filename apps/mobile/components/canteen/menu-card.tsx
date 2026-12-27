import type { ReactNode } from 'react';

import { Card, Text } from '@klasso/ui-mobile';
import type { CanteenMenu } from '@/lib/api/canteen';
import { asTitle } from '@/lib/i18n/punctuation';
import { dayName } from './day-name';
import { MenuContents } from './menu-contents';

/** The menu of a day, for parents and for the staff, who get `children` to change it. */
export function MenuCard({ menu, children }: { menu: CanteenMenu; children?: ReactNode }) {
  return (
    <Card style={{ marginBottom: 12 }}>
      <Text variant="cardTitle" style={{ marginBottom: 8 }}>
        {asTitle(dayName(menu.date))}
      </Text>
      <MenuContents menu={menu} />
      {children}
    </Card>
  );
}
