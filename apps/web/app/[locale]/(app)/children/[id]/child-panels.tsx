'use client';

import type { ReactNode } from 'react';

import { AttendanceStatusBadge } from '@/components/attendance/attendance-status-badge';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { getMyChildrenAttendance, getMyChildrenGrades } from '@/lib/api/my-children';
import type { MyChild } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { formatDay } from '@/lib/ui/format-day';

const LATEST_DAYS = 10;
const MARK_DECIMALS = 2;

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
  const { data, isError, refetch } = useResource(['my-children', 'grades'], getMyChildrenGrades);
  // The answer names the children, without their id.
  const name = `${child.firstName} ${child.lastName}`.trim();
  const grades = data?.find(({ childName }) => childName.trim() === name);
  const average = grades?.average;

  return (
    <Panel
      title="Notes (période en cours)"
      aside={
        average != null && (
          <span className="rounded-full bg-ambre-100 px-3 py-1 text-sm font-semibold text-ambre-700">
            Moy. {average.toFixed(MARK_DECIMALS)}/20
          </span>
        )
      }
    >
      {isError ? (
        <ErrorRetry message="Impossible de charger les notes." onRetry={refetch} />
      ) : !data ? (
        <Skeleton className="h-24 w-full" />
      ) : !grades?.subjects.length ? (
        <p className="text-sm text-muted-foreground">Aucune note saisie.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {grades.subjects.map(({ subjectName, subjectEmoji, grade, outOf }) => (
            <li key={subjectName} className="flex items-center justify-between py-2 text-sm">
              <span className="text-ink-900">
                {subjectEmoji ? `${subjectEmoji} ${subjectName}` : subjectName}
              </span>
              <span className="font-medium text-ink-700">
                {grade === null ? '—' : `${grade.toFixed(MARK_DECIMALS)}/${outOf}`}
              </span>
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
