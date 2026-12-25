'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { dayAfter, useSchoolTimeZone, useTaughtClasses, withClass } from '@/lib/api/classroom';
import { createHomework, HOMEWORK_KEY, updateHomework, type Homework } from '@/lib/api/homework';
import { listSubjects } from '@/lib/api/subjects';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import {
  homeworkChanges,
  homeworkInput,
  homeworkValues,
  type HomeworkValues,
} from '@/lib/validation/homework.schemas';
import { HomeworkForm } from './homework-form';

/** Homework is most often given from one lesson to the same one the week after. */
const USUAL_DELAY_DAYS = 7;

/** The subjects to choose from, with the one of the homework even before the list arrives. */
function useSubjectChoices(homework?: Homework) {
  const { data, isError, refetch } = useResource(['subjects'], listSubjects);
  const options = (data?.items ?? []).map(({ id, name, emoji }) => ({
    id,
    name: [emoji, name].filter(Boolean).join(' '),
  }));
  const { subjectId: id, subjectName: name } = homework ?? {};
  const isMissing = id && name && !options.some((option) => option.id === id);
  return {
    options: isMissing ? [{ id, name }, ...options] : options,
    isError: isError && !data,
    refetch,
  };
}

export interface HomeworkDialogProps {
  /** The homework to correct. Left out, a new one is given. */
  homework?: Homework;
  onClose: () => void;
}

export function HomeworkDialog({ homework, onClose }: HomeworkDialogProps) {
  const t = useTranslations('homework');
  const tCommon = useTranslations('common');
  const token = useAuthStore((s) => s.accessToken);
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const toast = useToast();
  const classes = useTaughtClasses();
  const tClasses = useSchoolTexts('classes');
  const subjects = useSubjectChoices(homework);

  const saving = useMutation({
    mutationFn: (values: HomeworkValues) =>
      homework
        ? updateHomework(requireToken(token), homework.id, homeworkChanges(homework, values))
        : createHomework(requireToken(token), homeworkInput(values)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HOMEWORK_KEY });
      toast.success(t(homework ? 'saved' : 'created'));
      onClose();
    },
  });
  const save = useSendOnce(saving.mutateAsync);

  return (
    <CrudModal
      open
      title={t(homework ? 'editTitle' : 'new')}
      onClose={onClose}
      dismissible={false}
      isBusy={saving.isPending}
    >
      <HomeworkForm
        defaultValues={
          homework
            ? homeworkValues(homework)
            : { dueDate: dayAfter(isoDateIn(timeZone), USUAL_DELAY_DAYS) }
        }
        submitLabel={tCommon(homework ? 'save' : 'create')}
        pending={saving.isPending}
        notSaved={<NotSaved what={t('notSaved')} error={saving.error} />}
        classes={{
          ...classes,
          groups: withClass(
            classes.groups,
            tClasses('current'),
            homework?.classId,
            homework?.className,
          ),
        }}
        subjects={subjects}
        isFollowed={(homework?.submissionCount ?? 0) > 0}
        onSubmit={save}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
