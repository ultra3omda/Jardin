import { View } from 'react-native';

import { ErrorState, Skeleton } from '@klasso/ui-mobile';
import { useDashboardOverview, type DashboardOverview } from '@/lib/api/dashboard';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { figureCards } from '@/lib/dashboard/cards';
import { AnnouncementsCard } from './announcements-card';
import { FigureCard } from './figure-card';
import { RegisterCard } from './register-card';
import { ToolsLink } from './tools-link';

interface TeamProps {
  role: UserRole;
  school: TenantType;
}

const GRID = { flexDirection: 'row', flexWrap: 'wrap', gap: 12 } as const;

/** What the people who work in a school read first: their figures of the day, then their tools. */
export function TeamDashboard({ role, school }: TeamProps) {
  const { data, isPending, refetch } = useDashboardOverview();
  if (isPending) return <Loading />;
  return (
    <>
      {data ? (
        <Figures role={role} school={school} overview={data} />
      ) : (
        <ErrorState
          message="Impossible de charger votre tableau de bord. Vérifiez votre connexion, puis réessayez."
          onRetry={() => void refetch()}
        />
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

function Figures({ role, school, overview }: TeamProps & { overview: DashboardOverview }) {
  return (
    <View style={GRID}>
      {figureCards(role, school).map((card) => (
        <FigureCard
          key={card.figure}
          card={card}
          overview={overview}
          isNursery={school === 'KINDERGARTEN'}
        />
      ))}
    </View>
  );
}

function Loading() {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Chargement" style={GRID}>
      {[1, 2, 3, 4].map((card) => (
        <Skeleton key={card} width="47.5%" height={118} radius={18} style={{ flexGrow: 1 }} />
      ))}
    </View>
  );
}
