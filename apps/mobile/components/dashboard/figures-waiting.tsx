import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Skeleton, useDelayedFlag } from '@klasso/ui-mobile';
import { HALF_OF_LINE } from './figure-card';
import { FIGURE_GRID } from './figure-grid';

interface FiguresWaitingProps {
  /** How many figures stand two on a line. */
  halves: number;
  /** How many take a whole line: the amounts. */
  wholes?: number;
}

/** The height of a figure: its name, then the figure. */
const FIGURE_HEIGHT = 96;

/**
 * The figures of Klasso itself that are on their way, at their shape: never a wheel in the page.
 * Nothing for a short wait (MASTER.md § 8).
 */
export function FiguresWaiting({ halves, wholes = 0 }: FiguresWaitingProps) {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={FIGURE_GRID}
    >
      {Array.from({ length: halves }, (_, figure) => (
        <Skeleton
          key={`half-${figure}`}
          height={FIGURE_HEIGHT}
          shape="block"
          style={HALF_OF_LINE}
        />
      ))}
      {Array.from({ length: wholes }, (_, figure) => (
        <Skeleton key={`whole-${figure}`} height={FIGURE_HEIGHT} shape="block" />
      ))}
    </View>
  );
}
