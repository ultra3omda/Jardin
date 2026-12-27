import type { StatusRole } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { StatusChip } from '@/components/ui/status-chip';
import type { InviteStatus } from '@/lib/api/admin-tenants';

/** Where a school stands with the person who will direct it. */
export type DirectionState = 'active' | 'invited' | 'expired' | 'missing';

/** What each state means (design-system/klasso/pages/console-klasso.md). */
const MEANING: Record<DirectionState, StatusRole> = {
  active: 'positive',
  invited: 'info',
  expired: 'caution',
  missing: 'negative',
};

/** `isDirected`: somebody already uses Klasso at the head of the school. */
export function directionState(isDirected: boolean, invitation: InviteStatus): DirectionState {
  if (isDirected) return 'active';
  if (invitation === 'pending') return 'invited';
  return invitation === 'expired' ? 'expired' : 'missing';
}

export function DirectionBadge({ state }: { state: DirectionState }) {
  const t = useTranslations('schools.direction');
  return <StatusChip role={MEANING[state]}>{t(state)}</StatusChip>;
}
