'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { StatusIcon } from '@/components/ui/status-icon';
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
    <Surface className="space-y-4">
      <div role="status">
        <h2 className="flex items-center gap-2 text-lg font-semibold leading-[1.625rem] text-foreground">
          <StatusIcon role="positive" className="h-5 w-5 shrink-0 text-positive" />
          {t('enrolled')}
        </h2>
        <p className="mt-1 text-base text-muted-foreground">
          {t('joins', {
            name: `${student.firstName} ${student.lastName}`,
            class: student.classroom,
          })}
          {upload.isPending && ` ${t('sendingPhoto')}`}
        </p>
      </div>

      {photo && upload.error && (
        <Notice
          role="negative"
          action={
            <Button type="button" variant="outline" onClick={() => sendPhoto(photo)}>
              {tCommon('retry')}
            </Button>
          }
        >
          {t('photoNotSaved', { reason: errorText(upload.error) })}
        </Notice>
      )}

      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={`/students/${student.id}`}>{t('openFile')}</Link>
        </Button>
        <Button type="button" variant="outline" onClick={onNext}>
          {t('enrolAnother')}
        </Button>
        <Button asChild variant="outline">
          <Link href="/students">{t('backToList')}</Link>
        </Button>
      </div>
    </Surface>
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
