import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Skeleton } from '@klasso/ui-mobile';
import { useDashboardOverview } from '@/lib/api/dashboard';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { AnnouncementsCard } from './announcements-card';
import { DashboardNotLoaded } from './dashboard-not-loaded';
import { FIGURE_GRID, FigureGrid } from './figure-grid';
import { RegisterCard } from './register-card';
import { ToolsLink } from './tools-link';

/** What the people who work in a school read first: their figures of the day, then their tools. */
export function TeamDashboard({ role, school }: { role: UserRole; school: TenantType }) {
  const { data, isPending, refetch } = useDashboardOverview();
  if (isPending) return <Loading />;
  return (
    <>
      {data ? (
        <FigureGrid role={role} school={school} overview={data} />
      ) : (
        <DashboardNotLoaded onRetry={() => void refetch()} />
      )}
      {/* The tools do not depend on the figures. */}
      <ToolsLink role={role} school={school} />
      {data ? (
        <>
          <RegisterCard overview={data} isNursery={school === 'KINDERGARTEN'} />
          <AnnouncementsCard announcements={data.announcements} />
        </>
      ) : null}
    </>
  );
}

function Loading() {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={FIGURE_GRID}
    >
      {[1, 2, 3, 4].map((card) => (
        <Skeleton key={card} width="47.5%" height={118} radius={18} style={{ flexGrow: 1 }} />
      ))}
    </View>
  );
}
