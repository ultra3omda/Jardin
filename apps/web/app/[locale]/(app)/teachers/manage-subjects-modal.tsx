'use client';

import { whose } from '@ecole-saas/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { NoSubjectHint } from '@/components/classes/no-subject-hint';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal, ModalActions } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { listTeacherSubjects, setTeacherSubjects, type Subject } from '@/lib/api/subjects';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSubjects } from '@/lib/school/use-subjects';
import { useToast } from '@/lib/ui/use-toast';

interface Props {
  teacher: { id: string; firstName: string; lastName: string };
  onClose: () => void;
}

/** Which subjects somebody teaches. Saving replaces them all. */
export function ManageSubjectsModal({ teacher, onClose }: Props) {
  const t = useTranslations('teachers');
  const save = useSaveSubjects(teacher.id, onClose);
  return (
    <Modal
      open
      title={t('subjectsOf', whose(`${teacher.firstName} ${teacher.lastName}`))}
      description={t('subjectsText')}
      onClose={onClose}
      isBusy={save.isPending}
    >
      <Subjects teacherId={teacher.id} save={save} onClose={onClose} />
    </Modal>
  );
}

function useSaveSubjects(teacherId: string, onSaved: () => void) {
  const t = useTranslations('teachers');
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  return useMutation({
    mutationFn: (chosen: string[]) =>
      setTeacherSubjects(requireToken(accessToken), teacherId, chosen),
    onSuccess: () => {
      toast.success(t('subjectsSaved'));
      onSaved();
    },
  });
}

interface SubjectsProps {
  teacherId: string;
  /** Owned by the window, which stays open until it is answered. */
  save: ReturnType<typeof useSaveSubjects>;
  onClose: () => void;
}

/** The boxes only show once both lists are known: ticked wrong, they would erase the subjects. */
function Subjects({ teacherId, save, onClose }: SubjectsProps) {
  const t = useTranslations('teachers');
  const tFields = useTranslations('fields');
  const subjects = useSubjects();
  const taught = useTaughtSubjects(teacherId);

  if (subjects.isError || taught.isLoadingError) {
    return (
      <ErrorRetry
        message={tFields('subjectsNotLoaded')}
        onRetry={() => {
          subjects.refetch();
          void taught.refetch();
        }}
      />
    );
  }
  if (!subjects.data || !taught.data) return <Skeleton className="h-32 w-full" />;
  if (subjects.data.length === 0) {
    return <NoSubjectHint>{t('noSubject')}</NoSubjectHint>;
  }
  return (
    <SubjectsForm subjects={subjects.data} taught={taught.data} save={save} onClose={onClose} />
  );
}

/** Read again each time the dialog opens: the form starts from what the server has now. */
function useTaughtSubjects(teacherId: string) {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ['teacher-subjects', teacherId],
    queryFn: async () => {
      const { items } = await listTeacherSubjects(requireToken(accessToken), teacherId);
      return items.map(({ subjectId }) => subjectId);
    },
    enabled: !!accessToken,
    gcTime: 0,
  });
}

interface FormProps extends Omit<SubjectsProps, 'teacherId'> {
  subjects: readonly Subject[];
  taught: string[];
}

function SubjectsForm({ subjects, taught, save, onClose }: FormProps) {
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const [chosen, setChosen] = useState(taught);
  const toggle = (id: string) =>
    setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);

  return (
    <>
      <ul className="grid gap-1 rounded-md border p-2 sm:grid-cols-2">
        {subjects.map(({ id, name, emoji }) => (
          <li key={id}>
            <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted/50">
              <input
                type="checkbox"
                checked={chosen.includes(id)}
                onChange={() => toggle(id)}
                className="h-4 w-4 accent-primary"
              />
              {emoji ? `${emoji} ${name}` : name}
            </label>
          </li>
        ))}
      </ul>
      {save.error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {errorText(save.error)}
        </p>
      )}
      <ModalActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
          {tCommon('cancel')}
        </Button>
        <Button type="button" onClick={() => save.mutate(chosen)} disabled={save.isPending}>
          {save.isPending ? tCommon('saving') : tCommon('save')}
        </Button>
      </ModalActions>
    </>
  );
}
