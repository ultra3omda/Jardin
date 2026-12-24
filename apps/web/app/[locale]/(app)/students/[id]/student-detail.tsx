'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useState } from 'react';

import { useOpenBalance } from '@/components/students/open-balance';
import { StudentAvatar } from '@/components/students/student-avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link, useRouter } from '@/i18n/routing';
import { ApiError } from '@/lib/api/http';
import { getStudent, restoreStudent, type StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTerms, type SchoolTerms } from '@/lib/school/use-school-terms';
import { formatEventDay } from '@/lib/ui/format-day';
import { useToast } from '@/lib/ui/use-toast';

import { EditStudentForm } from './edit-student-form';
import { ParentsSection } from './parents-section';
import { StudentFilePanels } from './student-file';

const PORTRAIT_SIDE = 64;
const NOT_FOUND = 404;

/** V2 — Module Élèves : la fiche d'un élève, et ce que la direction peut y changer. */
export function StudentDetail({ id }: { id: string }) {
  const terms = useSchoolTerms();
  const isDirection = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const [isEditing, setIsEditing] = useState(false);
  const {
    data: student,
    isLoading,
    error,
    refetch,
  } = useResource(['student', id], (token) => getStudent(token, id));

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (!student) {
    return error instanceof ApiError && error.status === NOT_FOUND ? (
      <p className="text-sm text-muted-foreground">{terms.student} introuvable.</p>
    ) : (
      <ErrorRetry message="Impossible de charger la fiche." onRetry={refetch} />
    );
  }

  const canChange = isDirection && !isEditing && !student.archivedAt;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href={'/students' as Route}
            className="text-sm text-muted-foreground hover:underline"
          >
            ← {terms.students}
          </Link>
          <div className="flex items-center gap-4">
            <StudentAvatar student={student} size={PORTRAIT_SIDE} />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {student.firstName} {student.lastName}
              </h1>
              <p className="text-sm text-muted-foreground">{placeOf(student, terms)}</p>
            </div>
          </div>
        </div>
        {canChange && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              Modifier
            </Button>
            <ArchiveButton student={student} />
          </div>
        )}
      </header>

      {student.archivedAt && <ArchivedNotice student={student} canRestore={isDirection} />}
      {isEditing ? (
        <EditStudentForm student={student} onClose={() => setIsEditing(false)} />
      ) : (
        <>
          <StudentFilePanels student={student} />
          <ParentsSection student={student} />
        </>
      )}
    </div>
  );
}

function placeOf({ status, classroom }: StudentFile, terms: SchoolTerms): string {
  if (status === 'ALUMNI') return terms.isKindergarten ? 'Enfant parti' : 'Ancien élève';
  return classroom ? `${terms.class} ${classroom}` : `Sans ${terms.class.toLowerCase()}`;
}

function ArchiveButton({ student }: { student: StudentFile }) {
  const router = useRouter();
  const terms = useSchoolTerms();
  const [isAsking, setIsAsking] = useState(false);
  const { archiveStudent, isAsked, question } = useOpenBalance([student]);
  const archive = useFileAction(archiveStudent, {
    onSuccess: () => router.push('/students' as Route),
    onSettled: () => setIsAsking(false),
  });
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setIsAsking(true)}>
        Archiver
      </Button>
      <ConfirmDialog
        open={isAsking && !isAsked}
        title={`Archiver ${student.firstName} ${student.lastName} ?`}
        description={`La fiche quitte toutes les listes. Rien n'est effacé : vous pouvez la restaurer à tout moment avec le filtre « ${terms.students} archivés ».`}
        confirmLabel="Archiver"
        destructive
        loading={archive.isPending}
        onConfirm={() => archive.mutate(student.id)}
        onCancel={() => setIsAsking(false)}
      />
      {question}
    </>
  );
}

function ArchivedNotice({ student, canRestore }: { student: StudentFile; canRestore: boolean }) {
  const timeZone = useAuthStore((s) => s.tenant?.timezone);
  const queryClient = useQueryClient();
  const restore = useFileAction(restoreStudent, {
    onSuccess: (restored) => queryClient.setQueryData(['student', student.id], restored),
  });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ambre-300 bg-accent px-4 py-3 text-sm text-accent-foreground">
      <p>Fiche archivée le {formatEventDay(student.archivedAt!, timeZone)}.</p>
      {canRestore && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={restore.isPending}
          onClick={() => restore.mutate(student.id)}
        >
          Restaurer
        </Button>
      )}
    </div>
  );
}

/** Archives or restores the file, then refreshes the lists it leaves or enters. */
function useFileAction<T>(
  send: (token: string, id: string) => Promise<T>,
  { onSuccess, onSettled }: { onSuccess: (answer: T) => void; onSettled?: () => void },
) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const errorText = useErrorMessage();
  return useMutation({
    mutationFn: (id: string) => send(requireToken(accessToken), id),
    onSuccess: (answer) => {
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      onSuccess(answer);
    },
    onError: (error) => toast.error(errorText(error)),
    onSettled,
  });
}
