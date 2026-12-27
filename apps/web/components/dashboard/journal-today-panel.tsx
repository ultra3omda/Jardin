'use client';

import { useTranslations } from 'next-intl';

import { JournalCard } from '@/app/[locale]/(app)/journal/journal-card';
import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';
import { Surface } from '@/components/ui/card';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Illustration } from '@/components/ui/illustration';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { listJournal } from '@/lib/api/journal';
import type { StudentDirectoryEntry } from '@/lib/api/student-directory';
import type { MyChild } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { markedIn } from '@/lib/dashboard/figures';
import { useResource } from '@/lib/hooks/use-resource';

import { AndOthers, NothingYet, Panel } from './panel';
import { useChildrenInCharge } from './use-children-in-charge';
import { useMyChildren } from './use-my-children';

/** Every child of a nursery: the most the API gives at once. */
const WHOLE_NURSERY = 500;
/** How many names are read at a glance. */
const NAMED = 8;
/** Width of the picture of a day that is not told yet, in pixels. */
const WAITING_PICTURE_WIDTH = 88;
/** How many stations the skeleton of a thread draws. */
const STATIONS = 5;

interface Props {
  day: string;
  overview: DashboardOverview;
}

/** The day of the children at the nursery, as far as it is told. */
export function JournalTodayPanel({ day, overview }: Props) {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <FamilyDay day={day} overview={overview} /> : <TeamDay day={day} />;
}

function useJournalOf(day: string) {
  const userId = useAuthStore((s) => s.user?.id);
  return useResource(['journal', 'today', userId, day], (token) =>
    listJournal(token, { date: day, page: 1, pageSize: WHOLE_NURSERY }),
  );
}

function CannotRead({ sources }: { sources: { refetch: () => void }[] }) {
  const tJournal = useTranslations('journal');
  return (
    <ErrorRetry
      message={tJournal('notLoaded')}
      onRetry={() => sources.forEach(({ refetch }) => refetch())}
    />
  );
}

/** For a parent: what is written about each of their children, and who has nothing yet. */
function FamilyDay({ day, overview }: Props) {
  const t = useTranslations('home.journal');
  const journal = useJournalOf(day);
  const children = useMyChildren(true);
  const isMissing = !journal.data || !children.data;
  // The register is counted for all the children of a parent: it names one only when alone.
  const isOnlyChild = children.data?.length === 1 && overview.totalStudents === 1;
  const presence = (isOnlyChild && markedIn(overview.todayAttendance)) || undefined;

  return (
    <Panel title={t('title')} link={{ label: t('view'), href: '/journal' }} isPlain>
      {isMissing && (journal.isError || children.isError) ? (
        <CannotRead sources={[journal, children]} />
      ) : isMissing ? (
        <ThreadSkeleton />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {children.data?.map((child) => {
            const entry = journal.data?.items.find(({ studentId }) => studentId === child.id);
            return entry ? (
              <JournalCard key={child.id} entry={entry} presence={presence} />
            ) : (
              <NotToldYet key={child.id} child={child} presence={presence} />
            );
          })}
        </div>
      )}
    </Panel>
  );
}

/** The shape of a thread that is coming: round stations, each with two lines. */
function ThreadSkeleton() {
  return (
    <div className="space-y-5 rounded-lg border border-hairline bg-card p-4 sm:max-w-md sm:p-5">
      {Array.from({ length: STATIONS }, (_, index) => (
        <div key={index} className="flex gap-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-5 w-40 max-w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface NotToldYetProps {
  child: MyChild;
  presence?: AttendanceStatus;
}

/** Not an error: the team writes the journal as the day goes. */
function NotToldYet({ child: { firstName, lastName }, presence }: NotToldYetProps) {
  const t = useTranslations('home.journal');
  const tStatus = useTranslations('rollCall.status');
  const name = `${firstName} ${lastName}`;
  return (
    <Surface asChild>
      <article aria-label={name} className="flex items-center gap-4">
        <Illustration
          name="journal-en-attente"
          width={WAITING_PICTURE_WIDTH}
          className="shrink-0"
        />
        <div className="min-w-0 space-y-1">
          <h3 className="break-words text-base font-semibold leading-6 text-foreground">{name}</h3>
          {presence && (
            <StatusChip domain="attendance" value={presence} size="md">
              {tStatus(presence)}
            </StatusChip>
          )}
          <p className="text-sm text-muted-foreground">{t('notYet')}</p>
        </div>
      </article>
    </Surface>
  );
}

/** For the direction and the educators: how many days are told, and whose are not. */
function TeamDay({ day }: { day: string }) {
  const t = useTranslations('home.journal');
  const journal = useJournalOf(day);
  const children = useChildrenInCharge(day);
  const isMissing = !journal.data || !children.data;
  const written = new Set(journal.data?.items.map(({ studentId }) => studentId));
  const missing = children.data?.filter(({ id }) => !written.has(id)) ?? [];
  const label = missing.length > 0 ? t('fill') : t('view');

  return (
    <Panel title={t('title')} link={{ label, href: '/journal' }}>
      {isMissing && (journal.isError || children.isError) ? (
        <CannotRead sources={[journal, children]} />
      ) : isMissing ? (
        <Skeleton className="h-24" />
      ) : (
        <Progress all={children.data?.length ?? 0} missing={missing} />
      )}
    </Panel>
  );
}

function Progress({ all, missing }: { all: number; missing: StudentDirectoryEntry[] }) {
  const t = useTranslations('home');
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  if (all === 0) {
    return (
      <NothingYet>{t(isTeacher ? 'journal.nobodyInCare' : 'journal.nobodyEnrolled')}</NothingYet>
    );
  }
  if (missing.length === 0) return <NothingYet>{t('journal.allFilled')}</NothingYet>;
  const named = missing.slice(0, NAMED);
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {t.rich('journal.filledFor', {
          count: all - missing.length,
          total: all,
          strong: (figure) => (
            <strong className="text-lg font-semibold tabular-nums text-foreground">{figure}</strong>
          ),
        })}
      </p>
      <h3 className="mb-2 mt-4 text-sm font-semibold text-muted-foreground">
        {t('journal.stillToFill')}
      </h3>
      <ul className="flex flex-wrap gap-2">
        {named.map(({ id, firstName, lastName }) => (
          <li
            key={id}
            className="rounded-full border border-hairline bg-sunken px-3 py-1 text-sm text-foreground"
          >
            {`${firstName} ${lastName}`}
          </li>
        ))}
      </ul>
      <AndOthers
        shown={named.length}
        total={missing.length}
        say={(count) => t('andOthers.people', { count })}
      />
    </>
  );
}
