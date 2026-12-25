'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { updateStudent, uploadStudentPhoto, type StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface Props {
  student: StudentFile;
  /** Chosen in the form. It can only be sent now that the pupil has a file to put it on. */
  photo: File | null;
  onNext: () => void;
}

/** The pupil is enrolled: what is left to send, and where to go next. */
export function StudentCreated({ student, photo, onNext }: Props) {
  const t = useSchoolTexts('students');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const { mutate: sendPhoto, ...upload } = useSendPhoto(student.id);
  useEffect(() => {
    if (photo) sendPhoto(photo);
  }, [photo, sendPhoto]);

  return (
    <div className="space-y-4 rounded-lg border bg-card p-6">
      <div role="status">
        <h2 className="text-lg font-semibold">{t('enrolled')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('joins', {
            name: `${student.firstName} ${student.lastName}`,
            class: student.classroom,
          })}
          {upload.isPending && ` ${t('sendingPhoto')}`}
        </p>
      </div>

      {photo && upload.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <p>{t('photoNotSaved', { reason: errorText(upload.error) })}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => sendPhoto(photo)}>
            {tCommon('retry')}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Button asChild size="sm">
          <Link href={`/students/${student.id}`}>{t('openFile')}</Link>
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onNext}>
          {t('enrolAnother')}
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/students">{t('backToList')}</Link>
        </Button>
      </div>
    </div>
  );
}

function useSendPhoto(studentId: string) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (photo: File) => {
      const token = requireToken(accessToken);
      const photoUrl = await uploadStudentPhoto(token, studentId, photo);
      return updateStudent(token, studentId, { photoUrl });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });
}
