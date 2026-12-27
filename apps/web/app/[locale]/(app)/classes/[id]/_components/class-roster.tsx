'use client';

import type { Route } from 'next';

import { StudentAvatar } from '@/components/students/student-avatar';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { listStudents } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { Section } from './section';

const LARGEST_CLASS = 100;

/** The pupils of the class today. */
export function ClassRoster({ classId }: { classId: string }) {
  const t = useSchoolTexts('classes');
  const tField = useSchoolTexts('fields');
  const { data, isError, refetch } = useResource(['students', 'by-class', classId], (token) =>
    listStudents(token, { classId, pageSize: LARGEST_CLASS }),
  );

  return (
    <Section title={data ? t('members', { number: data.total }) : tField('students')}>
      {isError ? (
        <ErrorRetry message={tField('studentsNotLoaded')} onRetry={refetch} />
      ) : !data ? (
        <Skeleton className="h-24 w-full" />
      ) : data.items.length === 0 ? (
        <p className="text-base text-muted-foreground">{t('noMember')}</p>
      ) : (
        // Lines on the paper, not cards: each opens the file of its pupil.
        <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((student) => (
            <li key={student.id} className="border-b border-hairline">
              <Link
                href={`/students/${student.id}` as Route}
                className="flex min-h-12 items-center gap-3 rounded-md px-2 py-1.5 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <StudentAvatar student={student} />
                <span className="min-w-0 break-words">
                  {student.firstName} {student.lastName}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
