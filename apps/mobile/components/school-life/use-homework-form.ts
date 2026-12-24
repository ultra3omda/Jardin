import { changedFields, isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useTaughtClassChoices } from '@/lib/api/class-choices';
import { HOMEWORK_KEY, createHomework, type Homework } from '@/lib/api/homework';
import { dayAfter, isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';

/** What the form shows. A class left undefined is the only one of the teacher. */
export interface HomeworkTexts {
  classId?: string;
  subjectId: string;
  title: string;
  instructions: string;
  dueDate: string;
  attachmentUrl: string;
}

export type HomeworkErrors = Partial<Record<keyof HomeworkTexts, string>>;

/** Homework is most often given from one lesson to the same one the week after. */
const USUAL_DELAY_DAYS = 7;

function findErrors(texts: HomeworkTexts): HomeworkErrors {
  return {
    classId: texts.classId ? undefined : i18n.t('fields.needed.class'),
    title: texts.title.trim() ? undefined : i18n.t('fields.needed.title'),
    instructions: texts.instructions.trim() ? undefined : i18n.t('fields.needed.instructions'),
    dueDate: isCalendarDay(texts.dueDate) ? undefined : i18n.t('fields.writeDate'),
  };
}

export function useHomeworkForm(onSaved: (homework: Homework) => void) {
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const classes = useTaughtClassChoices();
  const [errors, setErrors] = useState<HomeworkErrors>({});
  const [opened] = useState<HomeworkTexts>(() => ({
    classId: undefined,
    subjectId: '',
    title: '',
    instructions: '',
    dueDate: dayAfter(isoDateIn(timeZone), USUAL_DELAY_DAYS),
    attachmentUrl: '',
  }));
  const [typed, setTyped] = useState(opened);
  const texts = { ...typed, classId: typed.classId ?? classes.onlyClassId };

  const saving = useMutation({
    mutationFn: createHomework,
    onSuccess: (homework) => {
      void queryClient.invalidateQueries({ queryKey: HOMEWORK_KEY });
      onSaved(homework);
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  return {
    texts,
    errors,
    classes,
    change: (field: keyof HomeworkTexts) => (text: string) =>
      setTyped((known) => ({ ...known, [field]: text })),
    save: () => {
      const found = findErrors(texts);
      setErrors(found);
      if (Object.values(found).some(Boolean)) return;
      send({
        classId: texts.classId,
        subjectId: texts.subjectId || undefined,
        title: texts.title.trim(),
        instructions: texts.instructions.trim(),
        dueDate: texts.dueDate,
        attachmentUrl: texts.attachmentUrl || undefined,
      });
    },
    isUnsaved: !saving.isSuccess && changedFields(opened, typed).length > 0,
    isSaving: saving.isPending,
    saveError: saving.error,
  };
}

export type HomeworkForm = ReturnType<typeof useHomeworkForm>;
