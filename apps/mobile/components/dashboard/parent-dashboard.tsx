import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, Skeleton } from '@klasso/ui-mobile';
import { useDashboardOverview, type DashboardOverview } from '@/lib/api/dashboard';
import { useMyChildren, type MyChild } from '@/lib/api/parent';
import type { TenantType } from '@/lib/auth/types';
import { AnnouncementsCard } from './announcements-card';
import { DashboardNotLoaded } from './dashboard-not-loaded';
import { NurseryDay } from './nursery-day';
import { Pupils } from './pupils';
import { RecentJournal } from './recent-journal';
import { Shortcuts } from './shortcuts';
import { ToPay } from './to-pay';

/** What a parent reads first: what waits for them, how their children do, then the other screens. */
export function ParentDashboard({ school }: { school: TenantType }) {
  const overview = useDashboardOverview();
  const children = useMyChildren();
  const sources = [overview, children];
  const isNursery = school === 'KINDERGARTEN';

  const retry = () => sources.filter(({ data }) => !data).forEach(({ refetch }) => void refetch());

  if (sources.some(({ isPending }) => isPending)) return <Loading />;
  if (!overview.data || !children.data) {
    return (
      <>
        <DashboardNotLoaded onRetry={retry} />
        <Shortcuts school={school} />
      </>
    );
  }
  return (
    <>
      <ToPay overview={overview.data} />
      <Family overview={overview.data} pupils={children.data} isNursery={isNursery} />
      <Shortcuts school={school} />
      {isNursery ? null : <RecentJournal />}
      <AnnouncementsCard announcements={overview.data.announcements} />
    </>
  );
}

interface FamilyProps {
  overview: DashboardOverview;
  pupils: MyChild[];
  isNursery: boolean;
}

function Family({ overview, pupils, isNursery }: FamilyProps) {
  const { t } = useTranslation();
  if (pupils.length === 0) {
    return (
      <EmptyState
        icon="people-outline"
        title={t('children.none')}
        description={t('children.noneText')}
      />
    );
  }
  return isNursery ? (
    <NurseryDay overview={overview} pupils={pupils} />
  ) : (
    <Pupils pupils={pupils} />
  );
}

function Loading() {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 10, paddingTop: 8 }}
    >
      <Skeleton height={64} radius={14} />
      <Skeleton height={64} radius={14} />
      <Skeleton height={88} radius={14} />
    </View>
  );
}
