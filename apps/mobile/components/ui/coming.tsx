import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useDelayedFlag } from '@klasso/ui-mobile';

interface ComingProps {
  /** What is on its way, for a screen reader: "Chargement des messages". */
  label: string;
  /** The skeletons, at the shape of what comes. */
  children: ReactNode;
  /** Between two of them, as between two of what they stand for. */
  gap?: number;
}

/**
 * What stands for a part of a screen that is on its way. A short wait shows nothing, so the
 * screen does not flicker; a longer one shows the skeletons, never a wheel (MASTER.md § 8).
 */
export function Coming({ label, children, gap = 8 }: ComingProps) {
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View style={{ gap }} accessibilityRole="progressbar" accessibilityLabel={label}>
      {children}
    </View>
  );
}
