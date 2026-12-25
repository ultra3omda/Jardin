'use client';

import type { ReactNode } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { getDashboardOverview, type DashboardOverview } from '@/lib/api/dashboard';
import { useSchoolClock } from '@/lib/api/school-clock';
import type { AuthUser } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { DashboardConfig, PanelId } from '@/lib/dashboard/config';
import { headingOf } from '@/lib/dashboard/heading';
import { toDoItems } from '@/lib/dashboard/to-do-items';
import { useHomeWords } from '@/lib/dashboard/use-home-words';
import { useResource } from '@/lib/hooks/use-resource';

import { AbsencesPanel } from './absences-panel';
import { AnnouncementsPanel } from './announcements-panel';
import { ChildrenPanel } from './children-panel';
import { FigureCards, FigureCardsLoading } from './figure-cards';
import { IncidentsPanel } from './incidents-panel';
import { JournalTodayPanel } from './journal-today-panel';
import { NotesPanel } from './notes-panel';
import { QuickAction } from './quick-action';
import { ToDoPanel } from './to-do-panel';
import { useMyChildren } from './use-my-children';

interface PanelProps {
  overview: DashboardOverview;
  day: string;
  isParent: boolean;
}

/** One component for each panel a configuration can name: one that is missing does not compile. */
const PANELS: Record<PanelId, (props: PanelProps) => ReactNode> = {
  absences: ({ overview }) => <AbsencesPanel overview={overview} />,
  grades: ({ overview, isParent }) => (
    <NotesPanel grades={overview.recentGrades} isFamily={isParent} />
  ),
  journal: ({ day }) => <JournalTodayPanel day={day} />,
  incidents: () => <IncidentsPanel />,
};

interface Props {
  user: AuthUser;
  dashboard: DashboardConfig;
}

/** The first screen of someone in a school. */
export function SchoolDashboard({ user, dashboard }: Props) {
  const school = useAuthStore((s) => s.tenant?.type ?? null);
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

  return (
    <div className="space-y-5">
      <header className="pt-2">
        <h1 className="text-xl font-bold leading-tight text-ink-900 sm:text-2xl md:text-[28px]">
          {headingOf(user, school, children, t)}
        </h1>
        <p className="mt-1 text-sm text-ink-500 first-letter:uppercase">{formats.longDay(day)}</p>
      </header>

      {!overview && isError && <ErrorRetry message={t('notLoaded')} onRetry={refetch} />}
      {!overview && !isError && <FigureCardsLoading count={dashboard.kpis.length} />}
      {overview && (
        <>
          {user.role !== 'TEACHER' && <ToDoPanel items={toDoItems(user.role, overview, words)} />}
          <FigureCards cards={dashboard.kpis} overview={overview} />
        </>
      )}

      {isParent && <ChildrenPanel />}

      <nav
        aria-label={t('shortcuts')}
        className="grid grid-cols-2 gap-4 md:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]"
      >
        {dashboard.actions.map(({ label, ...action }) => (
          <QuickAction key={action.href} {...action} label={t(`actions.${label}`)} />
        ))}
      </nav>

      {overview && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-4 md:col-span-2">
            {dashboard.panels.map((id) => {
              const ShownPanel = PANELS[id];
              return <ShownPanel key={id} overview={overview} day={day} isParent={isParent} />;
            })}
          </div>
          <AnnouncementsPanel announcements={overview.announcements} />
        </div>
      )}
    </div>
  );
}
