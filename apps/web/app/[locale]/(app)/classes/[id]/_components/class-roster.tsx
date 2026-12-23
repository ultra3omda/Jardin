'use client';

import type { Route } from 'next';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { listStudents } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { Section } from './section';

const LARGEST_CLASS = 100;

/** The pupils of the class today. */
export function ClassRoster({ classId }: { classId: string }) {
  const terms = useSchoolTerms();
  const { data, isError, refetch } = useResource(['students', 'by-class', classId], (token) =>
    listStudents(token, { classId, pageSize: LARGEST_CLASS }),
  );

  return (
    <Section title={data ? `${terms.students} (${data.total})` : terms.students}>
      {isError ? (
        <ErrorRetry
          message={`Impossible de charger les ${terms.students.toLowerCase()}.`}
          onRetry={refetch}
        />
      ) : !data ? (
        <Skeleton className="h-24 w-full" />
      ) : data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aucun {terms.student.toLowerCase()} pour le moment.
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((student) => (
            <li key={student.id}>
              <Link
                href={`/students/${student.id}` as Route}
                className="block rounded-md border bg-card px-3 py-2 text-sm transition hover:bg-muted"
              >
                {student.lastName} {student.firstName}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
