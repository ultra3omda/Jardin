'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';

import { GradeInInk } from '@/components/grades/grade-in-ink';
import { Surface } from '@/components/ui/card';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusChip } from '@/components/ui/status-chip';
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
    <ul className="grid gap-4 sm:grid-cols-2">
      {pages.map(({ href, title, text }) => (
        <li key={href}>
          <Surface asChild interactive padding="none">
            <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-foreground">{title}</span>
                <span className="block text-sm text-muted-foreground">{text}</span>
              </span>
              <ChevronRight
                className="h-5 w-5 shrink-0 text-muted-foreground rtl:rotate-180"
                aria-hidden="true"
              />
            </Link>
          </Surface>
        </li>
      ))}
    </ul>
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
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id={titleId} className="text-lg font-semibold leading-[1.625rem] text-foreground">
          {title}
        </h2>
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
            {t('overall')} <GradeInInk className="text-base" value={grades.average} />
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
        <ul className="divide-y divide-hairline border-y border-hairline">
          {grades.subjects.map(({ subjectId, subjectName, grade, outOf }) => (
            <li
              key={subjectId}
              className="flex min-h-11 items-center justify-between gap-3 py-2 text-base"
            >
              <span className="min-w-0 break-words text-foreground">{subjectName}</span>
              <GradeInInk className="text-base" value={grade} outOf={outOf} />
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
  const tStatus = useTranslations('rollCall.status');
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
        <ul className="divide-y divide-hairline border-y border-hairline">
          {days.map(({ date, status }) => (
            <li
              key={date}
              className="flex min-h-11 items-center justify-between gap-3 py-2 text-base"
            >
              <span className="tabular-nums text-foreground">{day(date)}</span>
              <StatusChip domain="attendance" value={status} size="md">
                {tStatus(status)}
              </StatusChip>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
