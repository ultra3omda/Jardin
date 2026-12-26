import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ScreenHeader, Skeleton, Text, useDelayedFlag } from '@klasso/ui-mobile';
import type { OrganizationSummary } from '@/lib/api/commercial';
import { OrganizationSteps, OrganizationStepsSkeleton } from './organization-steps';
import { SignedContract } from './signed-contract';

/** Between two parts of a file (MASTER.md § 6). */
const BETWEEN_SECTIONS = 32;

/**
 * What is known of a school that an agent has registered: what it is, then where it stands on
 * its way to opening. A file is read: its parts lie on the paper, they are not cards to open.
 */
export function OrganizationDetails({ organization }: { organization: OrganizationSummary }) {
  const { t } = useTranslation();
  const { id, name, slug, type, contractsCount } = organization;
  return (
    <View>
      <ScreenHeader title={name} />
      <View style={{ gap: 12, marginBottom: BETWEEN_SECTIONS }}>
        <Fact label={t('sales.code')} value={slug} />
        <Fact label={t('fields.type')} value={t(`profile.schoolTypes.${type}`)} />
      </View>
      <OrganizationSteps organization={organization} />
      {contractsCount > 0 ? (
        <View style={{ marginTop: BETWEEN_SECTIONS }}>
          <SignedContract organizationId={id} />
        </View>
      ) : null}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text variant="hint" tone="muted">
        {label}
      </Text>
      <Text>{value}</Text>
    </View>
  );
}

/** While a school is read: the shape of its file. Nothing for a short wait (MASTER.md § 8). */
export function OrganizationSkeleton() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t('common.loading')}>
      <Skeleton width="60%" height={28} style={{ marginBottom: 24 }} />
      <View style={{ gap: 12, marginBottom: BETWEEN_SECTIONS }}>
        <Skeleton width="45%" height={16} />
        <Skeleton width="35%" height={16} />
      </View>
      <OrganizationStepsSkeleton />
    </View>
  );
}
