import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Skeleton, semantic, useDelayedFlag } from '@klasso/ui-mobile';

interface RowSkeletonsProps {
  /** How many rows stand for the list. */
  count?: number;
  /** Height of a row of the list they stand for. */
  rowHeight?: number;
  /** What is awaited, for a screen reader: "Chargement" when nothing more is known. */
  label?: string;
}

const ROWS = 6;
const ROW_HEIGHT = 64;
const MARK = 40;

const ROW: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  paddingHorizontal: 12,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
  backgroundColor: semantic.card,
};

/**
 * The rows of a list of people that is on its way, at their shape: never a wheel in the page.
 * Mounted while the list is awaited, it shows nothing during a short wait (MASTER.md § 8).
 */
export function RowSkeletons({ count = ROWS, rowHeight = ROW_HEIGHT, label }: RowSkeletonsProps) {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? t('common.loading')}
      style={{ gap: 8 }}
    >
      {Array.from({ length: count }, (_, row) => (
        <View key={row} style={[ROW, { minHeight: rowHeight }]}>
          <Skeleton width={MARK} height={MARK} shape="circle" />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width="55%" height={14} />
            <Skeleton width="30%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}
