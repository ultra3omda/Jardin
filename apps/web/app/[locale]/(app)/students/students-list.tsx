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
import {
  ActiveFilters,
  ClassFilter,
  FILTER_BOX,
  StudentSearch,
} from '@/components/students/student-filters';
import {
  useStudentPages,
  type StudentFilter,
  type StudentPages,
} from '@/components/students/use-student-pages';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Select } from '@/components/ui/select';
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
  const isArchive = pages.filter.status === 'ARCHIVED';
  const chosen = useChosenStudents(pages);
  const restoring = useRestoring();
  const restore = useForEachStudent({ send: restoring.restore, done: restoring.said });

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
      <ActiveFilters {...pages} />

      {pages.isLoading ? (
        <TableSkeleton rows={8} cols={4} />
      ) : pages.isError ? (
        <ErrorRetry message={tFields('studentsNotLoaded')} onRetry={pages.refetch} />
      ) : pages.total === 0 ? (
        <NoStudent
          filter={pages.filter}
          canWrite={canWrite}
          onClearSearch={() => pages.setTyped('')}
        />
      ) : (
        <>
          <StudentsTable
            students={pages.students}
            withContact={canWrite || role === 'STAFF'}
            selection={canWrite ? { value: chosen.selection, onChange: chosen.choose } : undefined}
            onRestore={isArchive ? (student) => restore.run([student], chosen.keep) : undefined}
          />
          <ListPagination
            {...pages}
            counted={t('count', { count: pages.total })}
            onPage={pages.setPage}
          />
        </>
      )}

      {canWrite && <ChosenActions chosen={chosen} isArchive={isArchive} restore={restore} />}
    </div>
  );
}

/** The pupils ticked on the page being shown: another page, or another filter, starts from nobody. */
function useChosenStudents({ students, filter, page }: StudentPages) {
  const [selection, setSelection] = useState<StudentSelection>(NOBODY);
  useEffect(() => setSelection(NOBODY), [filter, page]);
  return {
    selection,
    choose: setSelection,
    count: selectionCount(selection),
    students: students.filter((s) => isStudentSelected(selection, s.id)),
    keep: (ids: string[]) => setSelection(new Set(ids)),
    clear: () => setSelection(NOBODY),
  };
}

interface ChosenActionsProps {
  chosen: ReturnType<typeof useChosenStudents>;
  isArchive: boolean;
  restore: ReturnType<typeof useForEachStudent>;
}

/** What can be done with the ticked pupils, in the bar that rises under the list. */
function ChosenActions({ chosen, isArchive, restore }: ChosenActionsProps) {
  const t = useSchoolTexts('students');
  const [isArchiving, setIsArchiving] = useState(false);
  const { archiveStudent, isAsked, question } = useOpenBalance(chosen.students);
  const archive = useForEachStudent({
    send: archiveStudent,
    done: (_, { length: count }) => t('archived', { count }),
  });
  const exportFile = useStudentExport();

  return (
    <>
      <BulkActionBar placement="bottom" count={chosen.count} onClear={chosen.clear}>
        {isArchive ? (
          <Button
            type="button"
            variant="outline"
            disabled={restore.isPending}
            onClick={() => restore.run(chosen.students, chosen.keep)}
          >
            {t('restore')}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={exportFile.isPending}
              onClick={() => exportFile.mutate(chosen.students)}
            >
              {t('export')}
            </Button>
            <Button type="button" variant="destructive" onClick={() => setIsArchiving(true)}>
              {t('archive')}
            </Button>
          </>
        )}
      </BulkActionBar>
      <ConfirmDialog
        open={isArchiving && !isAsked}
        title={t('archiveQuestion', { count: chosen.students.length })}
        description={t('archiveText', { filter: t('statuses.ARCHIVED') })}
        confirmLabel={t('archive')}
        destructive
        loading={archive.isPending}
        onConfirm={() =>
          archive.run(chosen.students, (failedIds) => {
            chosen.keep(failedIds);
            setIsArchiving(false);
          })
        }
        onCancel={() => setIsArchiving(false)}
      />
      {question}
    </>
  );
}

/** The pupils of today, those who left, or those the direction archived. */
function StatusFilter({ filter, narrow }: Pick<StudentPages, 'filter' | 'narrow'>) {
  const t = useSchoolTexts('students');
  return (
    <Select
      value={filter.status}
      onChange={(e) => narrow({ status: e.target.value as StudentListStatus })}
      aria-label={t('show')}
      boxClassName={FILTER_BOX}
    >
      {STATUSES.map((status) => (
        <option key={status} value={status}>
          {t(`statuses.${status}`)}
        </option>
      ))}
    </Select>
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

interface NoStudentProps {
  filter: StudentFilter;
  canWrite: boolean;
  onClearSearch: () => void;
}

/** A search that finds nobody keeps an icon: the picture says « nothing here yet », not « no match ». */
function NoStudent({ filter, canWrite, onClearSearch }: NoStudentProps) {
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
        secondaryAction={{ label: tCommon('clearSearch'), onClick: onClearSearch }}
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
      secondaryAction={
        canWrite ? { label: t('importFile'), href: '/students/bulk-import' } : undefined
      }
    />
  );
}
