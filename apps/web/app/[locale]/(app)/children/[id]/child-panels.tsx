'use client';

import type { ReactNode } from 'react';

import { AttendanceStatusBadge } from '@/components/attendance/attendance-status-badge';
import { GradeBadge } from '@/components/grades/grade-badge';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { useMyGrades } from '@/lib/api/evaluations';
import { getMyChildrenAttendance } from '@/lib/api/my-children';
import type { MyChild } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { formatDay } from '@/lib/ui/format-day';

const LATEST_DAYS = 10;

const LINKS = [
  { href: '/bulletins', title: 'Bulletins', text: 'Télécharger le bulletin de notes' },
  { href: '/payments', title: 'Paiements', text: 'Factures et règlements' },
] as const;

export function OverviewPanel() {
  return (
    <section className="grid gap-4 sm:grid-cols-2">
      {LINKS.map(({ href, title, text }) => (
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
  const { data, isError, refetch } = useMyGrades();
  const grades = data?.find(({ studentId }) => studentId === child.id);
  const period = grades?.period;

  return (
    <Panel
      title="Notes"
      aside={
        grades?.average != null && (
          <p className="text-sm text-muted-foreground">
            Moyenne générale <GradeBadge value={grades.average} />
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
        <ErrorRetry message="Impossible de charger les notes." onRetry={refetch} />
      ) : !data ? (
        <Skeleton className="h-24 w-full" />
      ) : !grades?.subjects.length ? (
        <p className="text-sm text-muted-foreground">Aucune note saisie.</p>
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
  const { data, isError, refetch } = useResource(
    ['my-children', 'attendance'],
    getMyChildrenAttendance,
  );
  const days = data?.filter(({ studentId }) => studentId === child.id).slice(0, LATEST_DAYS);

  return (
    <Panel title="Présences récentes">
      {isError ? (
        <ErrorRetry message="Impossible de charger les présences." onRetry={refetch} />
      ) : !days ? (
        <Skeleton className="h-24 w-full" />
      ) : days.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun relevé de présence.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {days.map(({ date, status }) => (
            <li key={date} className="flex items-center justify-between py-2 text-sm">
              <span className="text-muted-foreground">{formatDay(date)}</span>
              <AttendanceStatusBadge status={status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
