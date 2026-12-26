import { useTranslation } from 'react-i18next';

import { StatusChip } from '@klasso/ui-mobile';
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
