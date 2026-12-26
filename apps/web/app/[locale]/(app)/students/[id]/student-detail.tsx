'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useOpenBalance } from '@/components/students/open-balance';
import { useRestoring } from '@/components/students/restoring';
import { StudentAvatar } from '@/components/students/student-avatar';
import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useRouter } from '@/i18n/routing';
import { ApiError } from '@/lib/api/http';
import { getStudent, type StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';

import { EditStudentForm } from './edit-student-form';
import { ParentsSection } from './parents-section';
import { StudentFilePanels } from './student-file';

const LIST = '/students';
const PORTRAIT_SIDE = 64;
const NOT_FOUND = 404;

/** V2 — Module Élèves : la fiche d'un élève, et ce que la direction peut y changer. */
export function StudentDetail({ id }: { id: string }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const isDirection = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const [isEditing, setIsEditing] = useState(false);
  const {
    data: student,
    isLoading,
    error,
    refetch,
  } = useResource(['student', id], (token) => getStudent(token, id));

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  const toList = <BackLink href={LIST} label={tFields('students')} />;
  if (!student) {
    return error instanceof ApiError && error.status === NOT_FOUND ? (
      <div className="space-y-4">
        {toList}
        <p className="text-sm text-muted-foreground">{t('unknown')}</p>
      </div>
    ) : (
      <ErrorRetry message={t('fileNotLoaded')} onRetry={refetch} />
    );
  }

  const canChange = isDirection && !isEditing && !student.archivedAt;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          {toList}
          <div className="flex items-center gap-4">
            <StudentAvatar student={student} size={PORTRAIT_SIDE} />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {student.firstName} {student.lastName}
              </h1>
              <Place student={student} />
            </div>
          </div>
        </div>
        {canChange && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              {tCommon('edit')}
            </Button>
            <ArchiveButton student={student} />
          </div>
        )}
      </header>

      {student.archivedAt && (
        <ArchivedNotice
          student={student}
          archivedAt={student.archivedAt}
          canRestore={isDirection}
        />
      )}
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

/** Where the pupil is in the school today. */
function Place({ student: { status, classroom } }: { student: StudentFile }) {
  const t = useSchoolTexts('students');
  const ofToday = classroom ? t('inClass', { name: classroom }) : t('withoutClass');
  return (
    <p className="text-sm text-muted-foreground">{status === 'ALUMNI' ? t('former') : ofToday}</p>
  );
}

function ArchiveButton({ student }: { student: StudentFile }) {
  const t = useSchoolTexts('students');
  const router = useRouter();
  const toast = useToast();
  const [isAsking, setIsAsking] = useState(false);
  const { archiveStudent, isAsked, question } = useOpenBalance([student]);
  const archive = useFileAction(archiveStudent, {
    onSuccess: () => {
      toast.success(t('archived', { count: 1 }));
      router.push(LIST);
    },
    onSettled: () => setIsAsking(false),
  });
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setIsAsking(true)}>
        {t('archive')}
      </Button>
      <ConfirmDialog
        open={isAsking && !isAsked}
        title={t('archiveOneQuestion', { name: `${student.firstName} ${student.lastName}` })}
        description={t('archiveOneText', { filter: t('statuses.ARCHIVED') })}
        confirmLabel={t('archive')}
        destructive
        loading={archive.isPending}
        onConfirm={() => archive.mutate(student.id)}
        onCancel={() => setIsAsking(false)}
      />
      {question}
    </>
  );
}

interface ArchivedNoticeProps {
  student: StudentFile;
  archivedAt: string;
  canRestore: boolean;
}

function ArchivedNotice({ student, archivedAt, canRestore }: ArchivedNoticeProps) {
  const t = useSchoolTexts('students');
  const { dayOf } = useFormats();
  const queryClient = useQueryClient();
  const toast = useToast();
  const restoring = useRestoring();
  const restore = useFileAction(restoring.restore, {
    onSuccess: (restored) => {
      queryClient.setQueryData(['student', student.id], restored);
      toast.success(restoring.said(`${student.firstName} ${student.lastName}`, [restored]));
    },
  });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-caution-dot/40 bg-caution-soft px-4 py-3 text-sm text-accent-foreground">
      <p>{t('archivedNotice', { day: dayOf(archivedAt) })}</p>
      {canRestore && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={restore.isPending}
          onClick={() => restore.mutate(student.id)}
        >
          {t('restore')}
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
