'use client';

import { useTranslations } from 'next-intl';

import { JournalCard } from '@/app/[locale]/(app)/journal/journal-card';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { listJournal } from '@/lib/api/journal';
import type { StudentDirectoryEntry } from '@/lib/api/student-directory';
import type { MyChild } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import { AndOthers, NothingYet, Panel } from './panel';
import { useChildrenInCharge } from './use-children-in-charge';
import { useMyChildren } from './use-my-children';

/** Every child of a nursery: the most the API gives at once. */
const WHOLE_NURSERY = 500;
/** How many names are read at a glance. */
const NAMED = 8;

/** The day of the children at the nursery, as far as it is told. */
export function JournalTodayPanel({ day }: { day: string }) {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <FamilyDay day={day} /> : <TeamDay day={day} />;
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
function FamilyDay({ day }: { day: string }) {
  const t = useTranslations('home.journal');
  const journal = useJournalOf(day);
  const children = useMyChildren(true);
  const isMissing = !journal.data || !children.data;

  return (
    <Panel title={t('title')} link={{ label: t('view'), href: '/journal' }}>
      {isMissing && (journal.isError || children.isError) ? (
        <CannotRead sources={[journal, children]} />
      ) : isMissing ? (
        <Skeleton className="h-32" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {children.data?.map((child) => {
            const entry = journal.data?.items.find(({ studentId }) => studentId === child.id);
            return entry ? (
              <JournalCard key={child.id} entry={entry} />
            ) : (
              <NotToldYet key={child.id} child={child} />
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function NotToldYet({ child: { firstName, lastName } }: { child: MyChild }) {
  const t = useTranslations('home.journal');
  const name = `${firstName} ${lastName}`;
  return (
    <article aria-label={name} className="rounded-xl border bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-navy-900">{name}</h3>
      <p className="mt-1 text-sm text-ink-500">{t('notYet')}</p>
    </article>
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
      <p className="text-sm text-ink-500">
        {t.rich('journal.filledFor', {
          count: all - missing.length,
          total: all,
          strong: (figure) => <strong className="text-lg font-bold text-ink-900">{figure}</strong>,
        })}
      </p>
      <h3 className="mb-2 mt-4 text-xs font-semibold text-ink-500">{t('journal.stillToFill')}</h3>
      <ul className="flex flex-wrap gap-2">
        {named.map(({ id, firstName, lastName }) => (
          <li
            key={id}
            className="rounded-full border border-slate-100 bg-slate-50/60 px-3 py-1 text-sm text-ink-900"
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
