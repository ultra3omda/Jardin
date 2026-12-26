import { isoDateIn } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Card, EmptyState, useDelayedFlag } from '@klasso/ui-mobile';
import { DayThreadSkeleton } from '@/components/school-life/day-thread';
import { useDashboardOverview, type DashboardOverview } from '@/lib/api/dashboard';
import { useMyChildren, type MyChild } from '@/lib/api/parent';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import type { TenantType } from '@/lib/auth/types';
import { childPresenceOf } from '@/lib/dashboard/child-presence';
import { AnnouncementsCard } from './announcements-card';
import { ChildChoice, FadingIn } from './child-choice';
import { DashboardNotLoaded } from './dashboard-not-loaded';
import { HomeScroll } from './home-scroll';
import { NurseryDay } from './nursery-day';
import { PupilDay } from './pupils';
import { RecentJournal } from './recent-journal';
import { Shortcuts } from './shortcuts';
import { ToPay } from './to-pay';

/** As many announcements as the first screen of a parent shows. */
const LAST_ANNOUNCEMENTS = 2;

/**
 * What a parent reads first: the day of their child, then what they have to do, the last
 * announcements, and the way to everything else (pages/accueil-parent.md).
 */
export function ParentDashboard({ school }: { school: TenantType }) {
  const overview = useDashboardOverview();
  const children = useMyChildren();
  const sources = [overview, children];
  const [chosen, setChosen] = useState<string | null>(null);

  const retry = () => sources.filter(({ data }) => !data).forEach(({ refetch }) => void refetch());

  if (sources.some(({ isPending }) => isPending)) {
    return (
      <HomeScroll>
        <Loading />
      </HomeScroll>
    );
  }
  if (!overview.data || !children.data) {
    return (
      <HomeScroll>
        <DashboardNotLoaded onRetry={retry} />
        <Shortcuts school={school} />
      </HomeScroll>
    );
  }
  const pupils = children.data;
  const pupil = pupils.find(({ id }) => id === chosen) ?? pupils[0];
  return (
    <HomeScroll
      pinned={
        pupil && pupils.length > 1 ? (
          <ChildChoice pupils={pupils} chosenId={pupil.id} onChoose={setChosen} />
        ) : undefined
      }
    >
      {pupil ? (
        <FadingIn of={pupil.id}>
          <ChildToday pupil={pupil} overview={overview.data} school={school} />
        </FadingIn>
      ) : (
        <NoChild />
      )}
      <ToPay overview={overview.data} />
      {school === 'KINDERGARTEN' ? null : <RecentJournal />}
      <AnnouncementsCard announcements={overview.data.announcements} most={LAST_ANNOUNCEMENTS} />
      <Shortcuts school={school} />
    </HomeScroll>
  );
}

interface ChildTodayProps {
  pupil: MyChild;
  overview: DashboardOverview;
  school: TenantType;
}

function ChildToday({ pupil, overview, school }: ChildTodayProps) {
  const timeZone = useSchoolTimeZone();
  const presence = childPresenceOf(overview);
  if (school !== 'KINDERGARTEN') return <PupilDay pupil={pupil} presence={presence} />;
  const day = overview.today ?? isoDateIn(timeZone);
  // Each child keeps their own reading of the journal.
  return (
    <NurseryDay key={pupil.id} pupil={pupil} day={day} presence={presence} overview={overview} />
  );
}

function NoChild() {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon="people-outline"
      title={t('children.none')}
      description={t('children.noneText')}
    />
  );
}

/** The shape of what is coming: the thread of a day. Nothing for a wait too short to be seen. */
function Loading() {
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <Card>
      <DayThreadSkeleton />
    </Card>
  );
}
