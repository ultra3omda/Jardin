import { useTranslation } from 'react-i18next';

import { Text } from '@klasso/ui-mobile';
import type { DueGroup } from '@/lib/homework/due-groups';

/** Above the first homework of a group: « Pour demain », « Cette semaine », « Plus tard ». */
export function DueHeading({ group }: { group: DueGroup | undefined }) {
  const { t } = useTranslation();
  if (!group) return null;
  return (
    <Text
      variant="hintStrong"
      tone="muted"
      accessibilityRole="header"
      style={{ marginTop: 8, marginBottom: 8 }}
    >
      {t(`homework.groups.${group}`)}
    </Text>
  );
}
