import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormSheet } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import { assignClassTeacher, CLASSES_KEYS, type ClassSummary } from '@/lib/api/classes';
import { useAuthStore } from '@/lib/auth/store';
import { SubjectPicker, TeacherPicker } from './class-choices';

interface AssignTeacherSheetProps {
  schoolClass: ClassSummary;
  onClose: () => void;
}

/** Gives a class to a teacher, for one subject or for all of them. */
export function AssignTeacherSheet({ schoolClass, onClose }: AssignTeacherSheetProps) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const isKindergarten = useAuthStore((s) => s.tenant?.type === 'KINDERGARTEN');
  const [teacherUserId, setTeacherUserId] = useState('');
  const [subject, setSubject] = useState('');
  const [error, setError] = useState<string>();

  const assign = useMutation({
    mutationFn: () =>
      assignClassTeacher(schoolClass.id, { teacherUserId, ...(subject && { subject }) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CLASSES_KEYS.all });
      onClose();
    },
  });

  function submit() {
    setError(teacherUserId ? undefined : t('fields.needed.teacher'));
    if (teacherUserId) assign.mutate();
  }

  return (
    <FormSheet
      visible
      title={t('classes.assignTeacherTo', { name: schoolClass.name })}
      onClose={onClose}
      isBusy={assign.isPending}
      footer={
        <SheetButtons
          label={t('classes.assign')}
          onSubmit={submit}
          isSubmitting={assign.isPending}
          onClose={onClose}
        />
      }
    >
      <TeacherPicker value={teacherUserId} onChange={setTeacherUserId} error={error} />
      {isKindergarten ? null : (
        <SubjectPicker value={subject} onChange={setSubject} nothing={t('classes.allSubjects')} />
      )}
      <Refusal error={assign.error} />
    </FormSheet>
  );
}
