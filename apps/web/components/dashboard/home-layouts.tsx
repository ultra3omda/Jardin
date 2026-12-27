'use client';

import type { ReactNode } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { AuthUser } from '@/lib/auth/types';
import type { DashboardConfig, PanelId } from '@/lib/dashboard/config';
import { toDoItems } from '@/lib/dashboard/to-do-items';
import type { HomeWords } from '@/lib/dashboard/use-home-words';

import { AbsencesPanel } from './absences-panel';
import { AnnouncementsPanel } from './announcements-panel';
import { ChildrenPanel } from './children-panel';
import { FigureCards } from './figure-cards';
import { IncidentsPanel } from './incidents-panel';
import { JournalTodayPanel } from './journal-today-panel';
import { NotesPanel } from './notes-panel';
import { MoreLinks, Shortcuts } from './quick-action';
import { ToDoPanel } from './to-do-panel';

/** How many announcements a parent reads on the first screen: the last ones. */
const ANNOUNCEMENTS_FOR_A_PARENT = 2;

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
  journal: ({ day, overview }) => <JournalTodayPanel day={day} overview={overview} />,
  incidents: () => <IncidentsPanel />,
};

function Panels({ ids, ...props }: PanelProps & { ids: PanelId[] }) {
  return ids.map((id) => {
    const ShownPanel = PANELS[id];
    return <ShownPanel key={id} {...props} />;
  });
}

export interface HomeProps {
  user: AuthUser;
  dashboard: DashboardConfig;
  /** Left out until the figures of the school are read. */
  overview?: DashboardOverview;
  day: string;
  words: HomeWords;
  /** Whether the figures are on their way: the place of what they tell is then kept. */
  isLoading: boolean;
  /** Said where the figures will be, while they are on their way or when they did not come. */
  waiting: ReactNode;
}

/** What is told under the first blocks: the panels of the role, the announcements beside them. */
function Columns({ dashboard, overview, day }: HomeProps & { overview: DashboardOverview }) {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-3">
      <div className="space-y-8 lg:col-span-2">
        <Panels ids={dashboard.panels} overview={overview} day={day} isParent={false} />
      </div>
      <AnnouncementsPanel announcements={overview.announcements} />
    </div>
  );
}

/**
 * The direction and the staff open on what is to be handled today, the shortcuts beside it, then
 * the figures
 * (design-system/klasso/pages/accueil-direction.md).
 */
export function TeamHome(props: HomeProps) {
  const { user, dashboard, overview, words, isLoading, waiting } = props;
  // The figures did not come: there is nothing to put beside the shortcuts.
  if (!overview && !isLoading) {
    return (
      <>
        {waiting}
        <Shortcuts actions={dashboard.actions} t={words.t} />
      </>
    );
  }
  return (
    <>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 [&>*]:h-full">
          {overview ? (
            <ToDoPanel items={toDoItems(user.role, overview, words)} />
          ) : (
            <Skeleton className="min-h-52 rounded-2xl" />
          )}
        </div>
        <Shortcuts actions={dashboard.actions} t={words.t} isBeside />
      </div>
      {overview ? <FigureCards cards={dashboard.kpis} overview={overview} /> : waiting}
      {overview && <Columns {...props} overview={overview} />}
    </>
  );
}

/**
 * A teacher opens on what they come to do, the roll call first, then on where their class is;
 * the figures come last (design-system/klasso/pages/accueil-enseignant.md).
 */
export function TeacherHome(props: HomeProps) {
  const { dashboard, overview, words, waiting } = props;
  return (
    <>
      <Shortcuts actions={dashboard.actions} t={words.t} />
      {waiting}
      {overview && <Columns {...props} overview={overview} />}
      {overview && <FigureCards cards={dashboard.kpis} overview={overview} />}
    </>
  );
}

/**
 * A parent first reads news of their child, then what they have to do, and money only after
 * (design-system/klasso/pages/accueil-parent.md).
 */
export function FamilyHome({ user, dashboard, overview, day, words, waiting }: HomeProps) {
  const tellsTheDay = dashboard.panels.includes('journal');
  const others = dashboard.panels.filter((id) => id !== 'journal');
  const toDo = overview ? toDoItems(user.role, overview, words) : [];
  return (
    <>
      {waiting}
      {/* One column on a phone, in this order; on a large screen the news of the children, and
          beside it what the family has to do. */}
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {overview && tellsTheDay && <JournalTodayPanel day={day} overview={overview} />}
          {!tellsTheDay && <ChildrenPanel />}
          {overview && <Panels ids={others} overview={overview} day={day} isParent />}
        </div>
        {overview && (
          <div className="space-y-8">
            {toDo.length > 0 && <ToDoPanel items={toDo} title={words.t('toDo.familyTitle')} />}
            <AnnouncementsPanel
              announcements={overview.announcements.slice(0, ANNOUNCEMENTS_FOR_A_PARENT)}
            />
          </div>
        )}
      </div>
      {tellsTheDay && <ChildrenPanel />}
      {overview && <FigureCards cards={dashboard.kpis} overview={overview} />}
      <MoreLinks actions={dashboard.actions} t={words.t} />
    </>
  );
}
