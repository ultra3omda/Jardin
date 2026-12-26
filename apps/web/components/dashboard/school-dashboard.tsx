'use client';

import type { ReactNode } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { getDashboardOverview } from '@/lib/api/dashboard';
import { useSchoolClock } from '@/lib/api/school-clock';
import type { AuthUser, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { DashboardConfig } from '@/lib/dashboard/config';
import { headingOf } from '@/lib/dashboard/heading';
import { useHomeWords } from '@/lib/dashboard/use-home-words';
import { useResource } from '@/lib/hooks/use-resource';

import { FigureCardsLoading } from './figure-cards';
import { FamilyHome, TeacherHome, TeamHome, type HomeProps } from './home-layouts';
import { useMyChildren } from './use-my-children';
import { Welcome } from './welcome';

/** How many lines the skeleton of « à traiter » draws, for those who open on it. */
const TO_DO_SKELETON_LINES = 3;

/** In which order each role reads its first screen: it opens on what concerns it. */
const HOMES: Partial<Record<UserRole, (props: HomeProps) => ReactNode>> = {
  TEACHER: TeacherHome,
  PARENT: FamilyHome,
};

interface Props {
  user: AuthUser;
  dashboard: DashboardConfig;
}

/** The first screen of someone in a school. */
export function SchoolDashboard({ user, dashboard }: Props) {
  const tenant = useAuthStore((s) => s.tenant);
  const words = useHomeWords();
  const { t, formats } = words;
  const clock = useSchoolClock();
  const isParent = user.role === 'PARENT';
  const { data: children } = useMyChildren(isParent);
  const {
    data: overview,
    isError,
    refetch,
  } = useResource(['dashboard', 'overview', user.id], getDashboardOverview);
  const day = overview?.today ?? clock.today();
  const Home = HOMES[user.role] ?? TeamHome;
  const opensOnToDo = Home === TeamHome;

  const waiting = overview ? null : isError ? (
    <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
  ) : (
    <FigureCardsLoading
      count={dashboard.kpis.length}
      lines={opensOnToDo ? TO_DO_SKELETON_LINES : 0}
    />
  );

  return (
    <div className="space-y-8">
      <Welcome
        role={user.role}
        school={tenant?.type}
        title={headingOf(user, tenant?.type ?? null, children, t)}
        description={
          <>
            <span className="inline-block first-letter:capitalize">{formats.longDay(day)}</span>
            {/* The name of a school runs its own way, in a line that may run the other. */}
            {tenant?.name ? (
              <>
                <span className="hidden sm:inline">{' · '}</span>
                <bdi className="block sm:inline">{tenant.name}</bdi>
              </>
            ) : null}
          </>
        }
      />
      <Home
        user={user}
        dashboard={dashboard}
        overview={overview}
        day={day}
        words={words}
        waiting={waiting}
      />
    </div>
  );
}
