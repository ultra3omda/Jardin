'use client';

import type { ReactNode } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { getDashboardOverview } from '@/lib/api/dashboard';
import { useSchoolClock } from '@/lib/api/school-clock';
import type { AuthUser, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { DashboardConfig } from '@/lib/dashboard/config';
import { dayInWords } from '@/lib/dashboard/day-in-words';
import { headingOf } from '@/lib/dashboard/heading';
import { partOfDay } from '@/lib/dashboard/part-of-day';
import { useHomeWords } from '@/lib/dashboard/use-home-words';
import { useResource } from '@/lib/hooks/use-resource';

import { FigureCardsLoading } from './figure-cards';
import { FamilyHome, TeacherHome, TeamHome, type HomeProps } from './home-layouts';
import { useMyChildren } from './use-my-children';
import { Welcome } from './welcome';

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
  const now = partOfDay(clock);
  const school = tenant?.type ?? null;

  const waiting = overview ? null : isError ? (
    <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
  ) : (
    <FigureCardsLoading count={dashboard.kpis.length} />
  );

  return (
    <div className="space-y-8">
      <Welcome
        role={user.role}
        school={school}
        partOfDay={now}
        title={headingOf(user, school, children, t, now)}
        summary={overview ? dayInWords({ role: user.role, school }, overview, words) : null}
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
        isLoading={!overview && !isError}
        waiting={waiting}
      />
    </div>
  );
}
