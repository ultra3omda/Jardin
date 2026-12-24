import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { colors } from '@klasso/ui-mobile';
import { isLayoutRtl } from '@/lib/i18n';

interface ChevronProps {
  towards: 'next' | 'previous';
  size?: number;
  color?: string;
}

/** Points the way people read: what comes next is on the left in Arabic. */
export function Chevron({ towards, size = 20, color = colors.ink[500] }: ChevronProps) {
  // Follows the language chosen on a screen that stays open.
  useTranslation();
  const pointsLeft = (towards === 'next') === isLayoutRtl();
  return (
    <Ionicons name={pointsLeft ? 'chevron-back' : 'chevron-forward'} size={size} color={color} />
  );
}
