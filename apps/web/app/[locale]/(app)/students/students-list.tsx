'use client';

import type { Route } from 'next';
import {
  initSelection,
  isStudentSelected,
  selectionCount,
  type StudentSelection,
} from '@ecole-saas/shared';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { BulkActionBar } from '@/components/crud/bulk-action-bar';
import { ListPagination } from '@/components/crud/list-pagination';
import { useOpenBalance } from '@/components/students/open-balance';
import { ClassFilter, FILTER, StudentSearch } from '@/components/students/student-filters';
import { useStudentPages } from '@/components/students/use-student-pages';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import {
  exportStudents,
  restoreStudent,
  type ExportedStudent,
  type StudentListStatus,
  type StudentSummary,
} from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { countStudents } from '@/lib/school/count-students';
import { useSchoolTerms, type SchoolTerms } from '@/lib/school/use-school-terms';
import { downloadCsv, toCsv, type CsvColumn } from '@/lib/ui/export-csv';
import { useToast } from '@/lib/ui/use-toast';

import { StudentsTable } from './students-table';
import { namesOf, useForEachStudent } from './use-for-each-student';

const EXPORT_COLUMNS: CsvColumn<ExportedStudent>[] = [
  { header: 'Nom', value: (s) => s.lastName },
  { header: 'Prénom', value: (s) => s.firstName },
  { header: 'Classe', value: (s) => s.classroom },
  { header: 'Parent', value: (s) => s.parentEmail },
  { header: 'Date de naissance', value: (s) => s.dateOfBirth },
];

const NOBODY = initSelection([], 'none');

export function StudentsList() {
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = role === 'SCHOOL_ADMIN';
  const terms = useSchoolTerms();
  const pages = useStudentPages();
  const { students, filter, page } = pages;
  const isArchive = filter.status === 'ARCHIVED';

  const [selection, setSelection] = useState<StudentSelection>(NOBODY);
  const [isArchiving, setIsArchiving] = useState(false);

  // Selection is scoped to the visible page — reset it when page/filters change.
  useEffect(() => setSelection(NOBODY), [filter, page]);
  const selected = students.filter((s) => isStudentSelected(selection, s.id));

  const { archiveStudent, isAsked, question } = useOpenBalance(selected);
  const archive = useForEachStudent({
    send: archiveStudent,
    done: ({ length }) => `${countStudents(length, terms)} archivé${length > 1 ? 's' : ''}.`,
  });
  const restore = useForEachStudent({
    send: restoreStudent,
    done: (back) =>
      `${namesOf(back)} ${back.length > 1 ? 'sont' : 'est'} de retour dans les listes.`,
  });
  const exportFile = useStudentExport();
  const keepSelected = (ids: string[]) => setSelection(new Set(ids));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <StudentSearch {...pages} />
        {canWrite && (
          <>
            <ClassFilter {...pages} />
            <select
              value={filter.status}
              onChange={(e) => pages.narrow({ status: e.target.value as StudentListStatus })}
              aria-label="Afficher"
              className={FILTER}
            >
              <option value="ACTIVE">{terms.students} présents</option>
              <option value="ALUMNI">{leaversLabel(terms)}</option>
              <option value="ARCHIVED">{terms.students} archivés</option>
            </select>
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
              Restaurer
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
                Exporter CSV
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setIsArchiving(true)}
              >
                Archiver
              </Button>
            </>
          )}
        </BulkActionBar>
      )}

      {pages.isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : pages.isError ? (
        <ErrorRetry
          message={`Impossible de charger les ${terms.students.toLowerCase()}.`}
          onRetry={pages.refetch}
        />
      ) : students.length === 0 ? (
        <NoStudent {...{ filter, terms, canWrite }} />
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
            counted={countStudents(pages.total, terms)}
            onPage={pages.setPage}
          />
        </>
      )}

      <ConfirmDialog
        open={isArchiving && !isAsked}
        title={`Archiver ${countStudents(selected.length, terms)} ?`}
        description={`La sélection quitte toutes les listes. Rien n'est effacé : vous pouvez la restaurer à tout moment avec le filtre « ${terms.students} archivés ».`}
        confirmLabel="Archiver"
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

/** Asks the API for the file, which records who takes it out, and hands it to the browser. */
function useStudentExport() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const toast = useToast();
  const errorText = useErrorMessage();
  return useMutation({
    mutationFn: (students: StudentSummary[]) =>
      exportStudents(
        requireToken(accessToken),
        students.map((s) => s.id),
      ),
    onSuccess: (rows) => downloadCsv('eleves.csv', toCsv(rows, EXPORT_COLUMNS)),
    onError: (error) => toast.error(errorText(error)),
  });
}

function leaversLabel(terms: SchoolTerms): string {
  return terms.isKindergarten ? 'Enfants partis' : 'Anciens élèves';
}

interface NoStudentProps {
  filter: { search: string; classId: string; status: StudentListStatus };
  terms: SchoolTerms;
  canWrite: boolean;
}

function NoStudent({ filter, terms, canWrite }: NoStudentProps) {
  const isWholeSchool = !filter.search && !filter.classId && filter.status === 'ACTIVE';
  const student = terms.student.toLowerCase();
  return (
    <div className="rounded-lg border bg-card p-8 text-center">
      <p className="text-sm text-muted-foreground">
        {filter.search
          ? `Aucun ${student} ne correspond à « ${filter.search} ».`
          : isWholeSchool
            ? `Aucun ${student} enregistré.`
            : `Aucun ${student} dans cette sélection.`}
      </p>
      {canWrite && isWholeSchool && (
        <Link
          href={'/students/new' as Route}
          className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
        >
          Créer le premier {student} →
        </Link>
      )}
    </div>
  );
}
