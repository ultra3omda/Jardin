'use client';

import {
  initSelection,
  isStudentSelected,
  selectionCount,
  type StudentSelection,
} from '@ecole-saas/shared';
import { useMutation } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { BulkActionBar } from '@/components/crud/bulk-action-bar';
import { ListPagination } from '@/components/crud/list-pagination';
import { useOpenBalance } from '@/components/students/open-balance';
import { useRestoring } from '@/components/students/restoring';
import { ClassFilter, FILTER, StudentSearch } from '@/components/students/student-filters';
import {
  useStudentPages,
  type StudentFilter,
  type StudentPages,
} from '@/components/students/use-student-pages';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import {
  exportStudents,
  type ExportedStudent,
  type StudentListStatus,
  type StudentSummary,
} from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { downloadCsv, toCsv, type CsvColumn } from '@/lib/ui/export-csv';
import { useToast } from '@/lib/ui/use-toast';

import { StudentsTable } from './students-table';
import { useForEachStudent } from './use-for-each-student';

const STATUSES: StudentListStatus[] = ['ACTIVE', 'ALUMNI', 'ARCHIVED'];
const NOBODY = initSelection([], 'none');

export function StudentsList() {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = role === 'SCHOOL_ADMIN';
  const pages = useStudentPages();
  const { students, filter, page } = pages;
  const isArchive = filter.status === 'ARCHIVED';

  const [selection, setSelection] = useState<StudentSelection>(NOBODY);
  const [isArchiving, setIsArchiving] = useState(false);

  // Selection is scoped to the visible page — reset it when page/filters change.
  useEffect(() => setSelection(NOBODY), [filter, page]);
  const selected = students.filter((s) => isStudentSelected(selection, s.id));
  const keepSelected = (ids: string[]) => setSelection(new Set(ids));

  const { archiveStudent, isAsked, question } = useOpenBalance(selected);
  const archive = useForEachStudent({
    send: archiveStudent,
    done: (_, { length: count }) => t('archived', { count }),
  });
  const restoring = useRestoring();
  const restore = useForEachStudent({ send: restoring.restore, done: restoring.said });
  const exportFile = useStudentExport();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <StudentSearch {...pages} />
        {canWrite && (
          <>
            <ClassFilter {...pages} />
            <StatusFilter {...pages} />
          </>
        )}
      </div>

      {canWrite && (
        <BulkActionBar count={selectionCount(selection)} onClear={() => setSelection(NOBODY)}>
          {isArchive ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={restore.isPending}
              onClick={() => restore.run(selected, keepSelected)}
            >
              {t('restore')}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={exportFile.isPending}
                onClick={() => exportFile.mutate(selected)}
              >
                {t('export')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setIsArchiving(true)}
              >
                {t('archive')}
              </Button>
            </>
          )}
        </BulkActionBar>
      )}

      {pages.isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : pages.isError ? (
        <ErrorRetry message={tFields('studentsNotLoaded')} onRetry={pages.refetch} />
      ) : pages.total === 0 ? (
        <NoStudent filter={filter} canWrite={canWrite} />
      ) : (
        <>
          <StudentsTable
            students={students}
            withContact={canWrite || role === 'STAFF'}
            selection={canWrite ? { value: selection, onChange: setSelection } : undefined}
            onRestore={isArchive ? (student) => restore.run([student], keepSelected) : undefined}
          />
          <ListPagination
            {...pages}
            counted={t('count', { count: pages.total })}
            onPage={pages.setPage}
          />
        </>
      )}

      <ConfirmDialog
        open={isArchiving && !isAsked}
        title={t('archiveQuestion', { count: selected.length })}
        description={t('archiveText', { filter: t('statuses.ARCHIVED') })}
        confirmLabel={t('archive')}
        destructive
        loading={archive.isPending}
        onConfirm={() =>
          archive.run(selected, (failedIds) => {
            keepSelected(failedIds);
            setIsArchiving(false);
          })
        }
        onCancel={() => setIsArchiving(false)}
      />
      {question}
    </div>
  );
}

/** The pupils of today, those who left, or those the direction archived. */
function StatusFilter({ filter, narrow }: Pick<StudentPages, 'filter' | 'narrow'>) {
  const t = useSchoolTexts('students');
  return (
    <select
      value={filter.status}
      onChange={(e) => narrow({ status: e.target.value as StudentListStatus })}
      aria-label={t('show')}
      className={FILTER}
    >
      {STATUSES.map((status) => (
        <option key={status} value={status}>
          {t(`statuses.${status}`)}
        </option>
      ))}
    </select>
  );
}

/** Asks the API for the file, which records who takes it out, and hands it to the browser. */
function useStudentExport() {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const accessToken = useAuthStore((s) => s.accessToken);
  const toast = useToast();
  const errorText = useErrorMessage();
  const columns: CsvColumn<ExportedStudent>[] = [
    { header: tFields('lastName'), value: (s) => s.lastName },
    { header: tFields('firstName'), value: (s) => s.firstName },
    { header: tFields('class'), value: (s) => s.classroom },
    { header: t('parent'), value: (s) => s.parentEmail },
    { header: t('birthDate'), value: (s) => s.dateOfBirth },
  ];
  return useMutation({
    mutationFn: (students: StudentSummary[]) =>
      exportStudents(
        requireToken(accessToken),
        students.map((s) => s.id),
      ),
    onSuccess: (rows) => downloadCsv(`${t('exportName')}.csv`, toCsv(rows, columns)),
    onError: (error) => toast.error(errorText(error)),
  });
}

function NoStudent({ filter, canWrite }: { filter: StudentFilter; canWrite: boolean }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const icon = <Users className="h-8 w-8" />;
  if (filter.search) {
    return (
      <EmptyState
        icon={icon}
        title={tFields('noStudentNamed', { text: filter.search })}
        description={tCommon('checkSpelling')}
      />
    );
  }
  if (filter.classId || filter.status !== 'ACTIVE') {
    return <EmptyState icon={icon} title={t('noneHere')} />;
  }
  return (
    <EmptyState
      illustration="aucun-eleve"
      title={t('none')}
      description={canWrite ? t('noneText') : undefined}
      action={canWrite ? { label: t('new'), href: '/students/new' } : undefined}
    />
  );
}
