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
import { ClassOptions } from '@/components/students/class-options';
import { PagesNav } from '@/components/students/pages-nav';
import { MAX_SEARCH_LENGTH, useStudentPages } from '@/components/students/use-student-pages';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { useClasses } from '@/lib/api/classes';
import {
  deleteStudent,
  exportStudents,
  restoreStudent,
  WITHOUT_CLASS,
  type ExportedStudent,
  type StudentListStatus,
  type StudentSummary,
} from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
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
const FIELD = 'h-10 rounded-md border border-input bg-background px-3 text-sm';

export function StudentsList() {
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = role === 'SCHOOL_ADMIN';
  const terms = useSchoolTerms();
  const pages = useStudentPages();
  const { students, filter, page } = pages;
  const isArchive = filter.status === 'ARCHIVED';

  const { data: classes = [] } = useClasses({ enabled: canWrite });
  const [selection, setSelection] = useState<StudentSelection>(NOBODY);
  const [isArchiving, setIsArchiving] = useState(false);

  // Selection is scoped to the visible page — reset it when page/filters change.
  useEffect(() => setSelection(NOBODY), [filter, page]);
  const selected = students.filter((s) => isStudentSelected(selection, s.id));

  const archive = useForEachStudent({
    send: deleteStudent,
    done: ({ length }) => `${countOf(length, terms)} archivé${length > 1 ? 's' : ''}.`,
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
        <input
          type="search"
          value={pages.typed}
          onChange={(e) => pages.setTyped(e.target.value)}
          maxLength={MAX_SEARCH_LENGTH}
          placeholder="Rechercher par nom ou prénom…"
          className={`${FIELD} w-full max-w-md`}
          aria-label={`Rechercher un ${terms.student.toLowerCase()}`}
        />
        {canWrite && (
          <>
            <select
              value={filter.classId}
              onChange={(e) => pages.narrow({ classId: e.target.value })}
              aria-label="Filtrer par classe"
              className={FIELD}
            >
              <option value="">Toutes les {terms.classes.toLowerCase()}</option>
              <option value={WITHOUT_CLASS}>Sans {terms.class.toLowerCase()}</option>
              <ClassOptions classes={classes} />
            </select>
            <select
              value={filter.status}
              onChange={(e) => pages.narrow({ status: e.target.value as StudentListStatus })}
              aria-label="Afficher"
              className={FIELD}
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
          <PagesNav page={page} totalPages={pages.totalPages} onChange={pages.setPage}>
            {countOf(pages.total, terms)}
          </PagesNav>
        </>
      )}

      <ConfirmDialog
        open={isArchiving}
        title={`Archiver ${countOf(selected.length, terms)} ?`}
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

function countOf(count: number, terms: SchoolTerms): string {
  return `${count} ${(count > 1 ? terms.students : terms.student).toLowerCase()}`;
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
