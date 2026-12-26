'use client';

import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ListPagination } from '@/components/crud/list-pagination';
import { StudentAvatar } from '@/components/students/student-avatar';
import { ActiveFilters, ClassFilter, StudentSearch } from '@/components/students/student-filters';
import { useStudentPages, type StudentPages } from '@/components/students/use-student-pages';
import { RowLink, Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { listStudents, type StudentSummary } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export default function EnrollmentsPage() {
  const t = useSchoolTexts('students');
  const pages = useStudentPages();
  const enrolled = useEnrolledCount();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('enrolments.title')}
        description={
          enrolled === undefined ? undefined : t('enrolments.count', { count: enrolled })
        }
      />

      <div className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <StudentSearch {...pages} />
          <ClassFilter {...pages} />
        </div>
        <ActiveFilters {...pages} />
      </div>

      {pages.isLoading ? (
        <TableSkeleton rows={8} cols={3} />
      ) : pages.isError ? (
        <ErrorRetry message={t('enrolments.notLoaded')} onRetry={pages.refetch} />
      ) : pages.total === 0 ? (
        <NoEnrolment pages={pages} />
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

/** Nobody found by a search offers to clear it; nobody at all leads to the first enrolment. */
function NoEnrolment({ pages: { filter, setTyped } }: { pages: StudentPages }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const icon = <Users className="h-8 w-8" aria-hidden="true" />;
  if (filter.search) {
    return (
      <EmptyState
        icon={icon}
        title={tFields('noStudentNamed', { text: filter.search })}
        description={tCommon('checkSpelling')}
        secondaryAction={{ label: tCommon('clearSearch'), onClick: () => setTyped('') }}
      />
    );
  }
  return <EmptyState icon={icon} title={filter.classId ? t('noneHere') : t('none')} />;
}

/** A line opens the file of its pupil, by a click or by Enter. */
function EnrollmentsTable({ students }: { students: StudentSummary[] }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const { day } = useFormats();
  return (
    <Table label={t('enrolments.list')}>
      <TableHead>
        <Th>{tFields('student')}</Th>
        <Th>{tFields('class')}</Th>
        <Th>{t('enrolmentDate')}</Th>
      </TableHead>
      <TableBody>
        {students.map((s) => (
          <Tr key={s.id} href={`/students/${s.id}`}>
            <Td>
              <span className="flex items-center gap-3 font-medium text-foreground">
                <StudentAvatar student={s} />
                <RowLink>
                  {s.firstName} {s.lastName}
                </RowLink>
              </span>
            </Td>
            <Td className="text-muted-foreground">{s.classroom || t('withoutClass')}</Td>
            <Td className="whitespace-nowrap tabular-nums text-muted-foreground">
              {day(s.enrollmentDate)}
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}
