'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { AttendanceStatusBadge } from '@/components/attendance/attendance-status-badge';
import { GradeBadge } from '@/components/grades/grade-badge';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { useMyGrades } from '@/lib/api/evaluations';
import { getMyChildrenAttendance } from '@/lib/api/my-children';
import type { MyChild } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';

const LATEST_DAYS = 10;

/** What else the school tells of the child: a nursery writes their days, a primary school marks them. */
function usePagesOfChild() {
  const t = useTranslations('children');
  const tJournal = useTranslations('journal');
  const tActivities = useTranslations('activities');
  const tReportCards = useTranslations('reportCards');
  const school = useAuthStore((s) => s.tenant?.type);
  const inNursery = [
    { href: '/journal', title: tJournal('title'), text: t('journalText') },
    { href: '/activities', title: tActivities('title'), text: t('activitiesText') },
  ];
  const inPrimary = [
    { href: '/bulletins', title: tReportCards('title'), text: t('reportCardsText') },
  ];
  return [
    ...(school === 'PRIMARY_SCHOOL' ? [] : inNursery),
    ...(school === 'KINDERGARTEN' ? [] : inPrimary),
    { href: '/payments', title: t('payments'), text: t('paymentsText') },
  ];
}

export function OverviewPanel() {
  const pages = usePagesOfChild();

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      {pages.map(({ href, title, text }) => (
        <Link
          key={href}
          href={href}
          className="rounded-xl border bg-white p-4 shadow-sm transition hover:shadow-md"
        >
          <p className="font-semibold text-navy-900">{title}</p>
          <p className="text-sm text-muted-foreground">{text}</p>
        </Link>
      ))}
    </section>
  );
}

function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold text-navy-900">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function GradesPanel({ child }: { child: MyChild }) {
  const t = useTranslations('marks');
  const { data, isError, refetch } = useMyGrades();
  const grades = data?.find(({ studentId }) => studentId === child.id);
  const period = grades?.period;

  return (
    <Panel
      title={t('title')}
      aside={
        grades?.average != null && (
          <p className="text-sm text-muted-foreground">
            {t('overall')} <GradeBadge value={grades.average} />
          </p>
        )
      }
    >
      {period && (
        <p className="-mt-2 mb-3 text-sm text-muted-foreground">
          {`${period.name} ${period.schoolYear}`}
        </p>
      )}
      {isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : !data ? (
        <Skeleton className="h-24 w-full" />
      ) : !grades?.subjects.length ? (
        <p className="text-sm text-muted-foreground">{t('noneYet')}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {grades.subjects.map(({ subjectId, subjectName, subjectEmoji, grade, outOf }) => (
            <li key={subjectId} className="flex items-center justify-between py-2 text-sm">
              <span className="text-ink-900">
                {subjectEmoji && <span aria-hidden="true">{subjectEmoji} </span>}
                {subjectName}
              </span>
              <GradeBadge value={grade} outOf={outOf} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function AttendancePanel({ child }: { child: MyChild }) {
  const t = useTranslations('children');
  const tRollCall = useTranslations('rollCall');
  const { day } = useFormats();
  const { data, isError, refetch } = useResource(
    ['my-children', 'attendance'],
    getMyChildrenAttendance,
  );
  const days = data?.filter(({ studentId }) => studentId === child.id).slice(0, LATEST_DAYS);

  return (
    <Panel title={t('recentAttendance')}>
      {isError ? (
        <ErrorRetry message={tRollCall('family.notLoaded')} onRetry={refetch} />
      ) : !days ? (
        <Skeleton className="h-24 w-full" />
      ) : days.length === 0 ? (
        <p className="text-sm text-muted-foreground">{tRollCall('family.empty')}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {days.map(({ date, status }) => (
            <li key={date} className="flex items-center justify-between py-2 text-sm">
              <span className="text-muted-foreground">{day(date)}</span>
              <AttendanceStatusBadge status={status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
