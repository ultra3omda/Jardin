import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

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
    setError(teacherUserId ? undefined : 'Enseignant requis');
    if (teacherUserId) assign.mutate();
  }

  return (
    <FormSheet
      visible
      title={`Affecter un enseignant à ${schoolClass.name}`}
      onClose={onClose}
      footer={
        <SheetButtons
          label="Affecter"
          onSubmit={submit}
          isSubmitting={assign.isPending}
          onClose={onClose}
        />
      }
    >
      <TeacherPicker value={teacherUserId} onChange={setTeacherUserId} error={error} />
      {isKindergarten ? null : (
        <SubjectPicker value={subject} onChange={setSubject} nothing="Toutes les matières" />
      )}
      <Refusal error={assign.error} />
    </FormSheet>
  );
}
