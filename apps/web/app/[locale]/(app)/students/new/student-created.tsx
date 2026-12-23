'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { updateStudent, uploadStudentPhoto, type StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

interface Props {
  student: StudentFile;
  /** Chosen in the form. It can only be sent now that the pupil has a file to put it on. */
  photo: File | null;
  onNext: () => void;
}

/** The pupil is enrolled: what is left to send, and where to go next. */
export function StudentCreated({ student, photo, onNext }: Props) {
  const terms = useSchoolTerms();
  const errorText = useErrorMessage();
  const { mutate: sendPhoto, ...upload } = useSendPhoto(student.id);
  useEffect(() => {
    if (photo) sendPhoto(photo);
  }, [photo, sendPhoto]);

  return (
    <div className="space-y-4 rounded-lg border bg-card p-6">
      <div role="status">
        <h2 className="text-lg font-semibold">{terms.student} inscrit</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {student.firstName} {student.lastName} rejoint {student.classroom}.
          {upload.isPending && ' Envoi de la photo…'}
        </p>
      </div>

      {photo && upload.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <p>La photo n’a pas été enregistrée. {errorText(upload.error)}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => sendPhoto(photo)}>
            Réessayer
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Button asChild size="sm">
          <Link href={`/students/${student.id}` as Route}>Voir la fiche</Link>
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onNext}>
          Inscrire un autre {terms.student.toLowerCase()}
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href={'/students' as Route}>Retour à la liste</Link>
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
