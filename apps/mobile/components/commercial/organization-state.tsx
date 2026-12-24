import { useTranslation } from 'react-i18next';

import { colors } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import type { OrganizationSummary, TenantStatus } from '@/lib/api/commercial';

const COLOURS: Record<TenantStatus, string> = {
  PENDING_ONBOARDING: colors.warning,
  ACTIVE: colors.success,
  SUSPENDED: colors.danger,
};

/** Whether a school is open. */
export function StateChip({ status }: { status: TenantStatus }) {
  const { t } = useTranslation();
  return <StatusChip label={t(`sales.states.${status}`)} color={COLOURS[status]} />;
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
