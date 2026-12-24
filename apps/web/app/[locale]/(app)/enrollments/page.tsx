'use client';

import { Users } from 'lucide-react';

import { ListPagination } from '@/components/crud/list-pagination';
import { ClassFilter, StudentSearch } from '@/components/students/student-filters';
import { useStudentPages } from '@/components/students/use-student-pages';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { listStudents, type StudentSummary } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export default function EnrollmentsPage() {
  const t = useSchoolTexts('students');
  const pages = useStudentPages();
  const enrolled = useEnrolledCount();
  const isFiltered = Boolean(pages.filter.search || pages.filter.classId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('enrolments.title')}
        description={
          enrolled === undefined ? undefined : t('enrolments.count', { count: enrolled })
        }
      />

      <div className="flex flex-wrap gap-3">
        <StudentSearch {...pages} />
        <ClassFilter {...pages} />
      </div>

      {pages.isLoading ? (
        <TableSkeleton rows={8} cols={3} />
      ) : pages.isError ? (
        <ErrorRetry message={t('enrolments.notLoaded')} onRetry={pages.refetch} />
      ) : pages.students.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title={isFiltered ? t('noneHere') : t('none')}
        />
      ) : (
        <>
          <EnrollmentsTable students={pages.students} />
          <ListPagination
            {...pages}
            counted={t('count', { count: pages.total })}
            onPage={pages.setPage}
          />
        </>
      )}
    </div>
  );
}

/** Pupils of the school today, whatever the page is filtered on. */
function useEnrolledCount(): number | undefined {
  const { data } = useResource(['students', 'enrolled-count'], (token) =>
    listStudents(token, { pageSize: 1 }),
  );
  return data?.total;
}

function EnrollmentsTable({ students }: { students: StudentSummary[] }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const { day } = useFormats();
  return (
    <div className="relative overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm" aria-label={t('enrolments.list')}>
        <thead className="bg-muted/50">
          <tr className="border-b text-xs font-semibold text-muted-foreground">
            {[tFields('student'), tFields('class'), t('enrolmentDate')].map((column) => (
              <th key={column} scope="col" className="px-4 py-3 text-start">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id} className="border-b last:border-0 hover:bg-muted/30">
              <td className="px-4 py-3 font-medium">
                <Link href={`/students/${s.id}`} className="hover:underline">
                  {s.lastName} {s.firstName}
                </Link>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {s.classroom || t('withoutClass')}
              </td>
              <td className="px-4 py-3 text-muted-foreground">{day(s.enrollmentDate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
