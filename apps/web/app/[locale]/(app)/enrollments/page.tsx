'use client';

import type { Route } from 'next';

import { PagesNav } from '@/components/students/pages-nav';
import { ClassFilter, StudentSearch } from '@/components/students/student-filters';
import { useStudentPages } from '@/components/students/use-student-pages';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { listStudents, type StudentSummary } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { countStudents } from '@/lib/school/count-students';
import { useSchoolTerms, type SchoolTerms } from '@/lib/school/use-school-terms';
import { formatDay } from '@/lib/ui/format-day';

export default function EnrollmentsPage() {
  const terms = useSchoolTerms();
  const pages = useStudentPages();
  const enrolled = useEnrolledCount();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">Inscriptions</h1>
        {enrolled !== undefined && (
          <p className="text-sm text-muted-foreground">
            {countStudents(enrolled, terms)} {enrolled > 1 ? 'inscrits' : 'inscrit'}
          </p>
        )}
      </header>

      <div className="flex flex-wrap gap-3">
        <StudentSearch {...pages} />
        <ClassFilter {...pages} />
      </div>

      {pages.isLoading ? (
        <TableSkeleton rows={8} cols={3} />
      ) : pages.isError ? (
        <ErrorRetry message="Impossible de charger les inscriptions." onRetry={pages.refetch} />
      ) : pages.students.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
          Aucun {terms.student.toLowerCase()} trouvé.
        </div>
      ) : (
        <>
          <EnrollmentsTable students={pages.students} terms={terms} />
          <PagesNav page={pages.page} totalPages={pages.totalPages} onChange={pages.setPage}>
            {countStudents(pages.total, terms)}
          </PagesNav>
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

function EnrollmentsTable({ students, terms }: { students: StudentSummary[]; terms: SchoolTerms }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm" aria-label="Liste des inscriptions">
        <thead className="bg-muted/50">
          <tr className="border-b text-start text-xs font-semibold text-muted-foreground">
            <th scope="col" className="px-4 py-3 text-start">
              {terms.student}
            </th>
            <th scope="col" className="px-4 py-3 text-start">
              {terms.class}
            </th>
            <th scope="col" className="px-4 py-3 text-start">
              Date d’inscription
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id} className="border-b last:border-0 hover:bg-muted/30">
              <td className="px-4 py-3 font-medium">
                <Link href={`/students/${s.id}` as Route} className="hover:underline">
                  {s.lastName} {s.firstName}
                </Link>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {s.classroom || `Sans ${terms.class.toLowerCase()}`}
              </td>
              <td className="px-4 py-3 text-muted-foreground">{formatDay(s.enrollmentDate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
