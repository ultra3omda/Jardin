import { useTranslation } from 'react-i18next';

import { StatusChip, type StatusRole } from '@klasso/ui-mobile';
import type { OrganizationSummary, TenantStatus } from '@/lib/api/commercial';

/** Whether a school is open. */
export function StateChip({ status }: { status: TenantStatus }) {
  const { t } = useTranslation();
  return <StatusChip domain="tenant" value={status} label={t(`sales.states.${status}`)} />;
}

/**
 * Where a school stands with the person who will direct it: somebody does as soon as an
 * invitation was answered, or the school set up by other means.
 */
export function directionOf({ inviteStatus, onboardingCompleted }: OrganizationSummary) {
  if (inviteStatus === 'consumed' || onboardingCompleted) return 'active';
  if (inviteStatus === 'pending') return 'invited';
  return inviteStatus === 'expired' ? 'expired' : 'missing';
}

export type Direction = ReturnType<typeof directionOf>;

/**
 * What each standing means among the six of a status (pages/console-klasso.md, « Statuts et
 * mots »). No value of the database says it, it is read from two: hence not in `STATUS_ROLE`.
 */
export const DIRECTION_MEANING = {
  active: 'positive',
  invited: 'info',
  expired: 'caution',
  missing: 'negative',
} as const satisfies Record<Direction, StatusRole>;

/** Who directs a school, or what is missing for somebody to. */
export function DirectionChip({ organization }: { organization: OrganizationSummary }) {
  const { t } = useTranslation();
  const direction = directionOf(organization);
  return (
    <StatusChip role={DIRECTION_MEANING[direction]} label={t(`sales.direction.${direction}`)} />
  );
}
