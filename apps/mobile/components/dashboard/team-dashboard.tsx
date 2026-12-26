import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Skeleton, useDelayedFlag } from '@klasso/ui-mobile';
import { useDashboardOverview, type DashboardOverview } from '@/lib/api/dashboard';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { toDoByTeacher, toHandleByDirection } from '@/lib/dashboard/to-handle';
import { AnnouncementsCard } from './announcements-card';
import { DashboardNotLoaded } from './dashboard-not-loaded';
import { FIGURE_GRID, FigureGrid } from './figure-grid';
import { MyGroups } from './my-groups';
import { RegisterCard } from './register-card';
import { SectionTitle } from './section-title';
import { ToHandle } from './to-handle';
import { ToolsLink } from './tools-link';

interface TeamDashboardProps {
  role: UserRole;
  school: TenantType;
}

/**
 * What the people who work in a school read first. The direction: what waits for it, then its
 * figures. A teacher: their classes of the day. The rest of the team: the figures of their work.
 */
export function TeamDashboard({ role, school }: TeamDashboardProps) {
  const { data, isPending, refetch } = useDashboardOverview();
  if (isPending) return <Loading />;
  return (
    <>
      {data ? (
        <Today role={role} school={school} overview={data} />
      ) : (
        <DashboardNotLoaded onRetry={() => void refetch()} />
      )}
      {/* The tools do not depend on the figures. */}
      <ToolsLink role={role} school={school} />
      {data ? <AnnouncementsCard announcements={data.announcements} /> : null}
    </>
  );
}

function Today({ role, school, overview }: TeamDashboardProps & { overview: DashboardOverview }) {
  const { t } = useTranslation();
  if (role === 'TEACHER') {
    return (
      <>
        <MyGroups overview={overview} school={school} />
        <ToHandle title={t('home.toDo.title')} lines={toDoByTeacher(overview, t, school)} />
      </>
    );
  }
  const isDirection = role === 'SCHOOL_ADMIN';
  return (
    <>
      {isDirection ? (
        <ToHandle
          title={t('home.handle.title')}
          lines={toHandleByDirection(overview, t, school)}
          whenEmpty={t('home.handle.nothing')}
        />
      ) : null}
      <SectionTitle>{t('home.figuresTitle')}</SectionTitle>
      <FigureGrid role={role} school={school} overview={overview} />
      <RegisterCard overview={overview} />
    </>
  );
}

/** Three lines of what waits, then four figures: the shape of what is coming. */
function Loading() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16, paddingTop: 16 }}
    >
      {[0, 1, 2].map((line) => (
        <Skeleton key={line} height={56} shape="block" />
      ))}
      <View style={FIGURE_GRID}>
        {[0, 1, 2, 3].map((figure) => (
          <Skeleton key={figure} width="47.5%" height={112} shape="block" style={{ flexGrow: 1 }} />
        ))}
      </View>
    </View>
  );
}
