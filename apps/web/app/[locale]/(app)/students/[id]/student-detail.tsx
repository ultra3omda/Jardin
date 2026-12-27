'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, FileBadge, Pencil, ReceiptText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DetailPage } from '@/components/crud/detail-page';
import { useOpenBalance } from '@/components/students/open-balance';
import { useRestoring } from '@/components/students/restoring';
import { StudentAvatar } from '@/components/students/student-avatar';
import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Notice } from '@/components/ui/notice';
import { RowMenu } from '@/components/ui/row-menu';
import { StatusChip } from '@/components/ui/status-chip';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link, useRouter } from '@/i18n/routing';
import { ApiError } from '@/lib/api/http';
import { getStudent, type StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';
import { useToast } from '@/lib/ui/use-toast';

import { EditStudentForm } from './edit-student-form';
import { ParentsSection } from './parents-section';
import { FamilyPanel, MedicalNotes, StudentFilePanels } from './student-file';

const LIST = '/students';
const PORTRAIT_SIDE = 64;
const NOT_FOUND = 404;

/** V2 — Module Élèves : la fiche d'un élève, et ce que la direction peut y changer. */
export function StudentDetail({ id }: { id: string }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const {
    data: student,
    isLoading,
    error,
    refetch,
  } = useResource(['student', id], (token) => getStudent(token, id));

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (student) return <FilePage student={student} />;
  return error instanceof ApiError && error.status === NOT_FOUND ? (
    <div className="space-y-4">
      <BackLink href={LIST} label={tFields('students')} />
      <p className="text-base text-muted-foreground">{t('unknown')}</p>
    </div>
  ) : (
    <ErrorRetry message={t('fileNotLoaded')} onRetry={refetch} />
  );
}

/** The file once loaded: who it is at the head of the page, then what is known, or the form. */
function FilePage({ student }: { student: StudentFile }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const isDirection = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const [isEditing, setIsEditing] = useState(false);
  const hasLeft = student.status === 'ALUMNI';
  const canChange = isDirection && !isEditing && !student.archivedAt;
  // Somebody who left has a chip beside the name, and no class any more.
  const place = student.classroom ? t('inClass', { name: student.classroom }) : t('withoutClass');

  return (
    <DetailPage
      backHref={LIST}
      backLabel={tFields('students')}
      title={`${student.firstName} ${student.lastName}`}
      subtitle={hasLeft ? undefined : place}
      portrait={<StudentAvatar student={student} size={PORTRAIT_SIDE} />}
      status={
        hasLeft && (
          <StatusChip domain="student" value={student.status} size="md">
            {t('former')}
          </StatusChip>
        )
      }
      actions={
        canChange && (
          <>
            <Shortcuts student={student} />
            <Button type="button" variant="outline" onClick={() => setIsEditing(true)}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              {tCommon('edit')}
            </Button>
            <ArchiveMenu student={student} />
          </>
        )
      }
    >
      {student.archivedAt && (
        <ArchivedNotice
          student={student}
          archivedAt={student.archivedAt}
          canRestore={isDirection}
        />
      )}
      {isEditing ? (
        <div className="max-w-3xl">
          <EditStudentForm student={student} onClose={() => setIsEditing(false)} />
        </div>
      ) : (
        <>
          {/* What is looked for in a hurry comes first: the health of the child, whom to call. */}
          <MedicalNotes notes={student.medicalNotes} />
          <div className="grid items-start gap-8 xl:grid-cols-2 xl:gap-10">
            <div className="space-y-8">
              <ParentsSection student={student} />
              <FamilyPanel student={student} />
            </div>
            <div className="space-y-8">
              <StudentFilePanels student={student} />
            </div>
          </div>
        </>
      )}
    </DetailPage>
  );
}

/** What the direction opens most from a file. A nursery gives no marks, hence no report card. */
function Shortcuts({ student }: { student: StudentFile }) {
  const t = useTranslations('students');
  const isNursery = useIsKindergarten();
  return (
    <>
      {!isNursery && (
        <Button asChild variant="outline">
          <Link href={`/students/${student.id}/bulletin` as never}>
            <FileBadge className="h-4 w-4" aria-hidden="true" />
            {t('reportCard')}
          </Link>
        </Button>
      )}
      <Button asChild variant="outline">
        <Link href={`/frais/impayes?student=${student.id}` as never}>
          <ReceiptText className="h-4 w-4" aria-hidden="true" />
          {t('owed')}
        </Link>
      </Button>
    </>
  );
}

function ArchiveMenu({ student }: { student: StudentFile }) {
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
      <RowMenu
        name={`${student.firstName} ${student.lastName}`}
        actions={[
          {
            label: t('archive'),
            icon: Archive,
            onSelect: () => setIsAsking(true),
            isDestructive: true,
          },
        ]}
      />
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
    <Notice
      role="caution"
      // It was there with the page: nothing to interrupt a screen reader for.
      announce={false}
      action={
        canRestore && (
          <Button
            type="button"
            variant="outline"
            loading={restore.isPending}
            onClick={() => restore.mutate(student.id)}
          >
            {t('restore')}
          </Button>
        )
      }
    >
      {t('archivedNotice', { day: dayOf(archivedAt) })}
    </Notice>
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
