import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { FormSheet, type PickerOption } from '@klasso/ui-mobile';
import { RemotePicker } from '@/components/students/remote-picker';
import { Refusal } from '@/components/ui/refusal';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import { assignClassTeacher, CLASSES_KEYS, type ClassSummary } from '@/lib/api/classes';
import { useDirectory } from '@/lib/api/staff';
import { useSubjects } from '@/lib/api/subjects';
import { useAuthStore } from '@/lib/auth/store';

const EVERY_SUBJECT = { value: '', label: 'Toutes les matières' };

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
      {isKindergarten ? null : <SubjectPicker value={subject} onChange={setSubject} />}
      <Refusal error={assign.error} />
    </FormSheet>
  );
}

interface ChoiceProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

function TeacherPicker(field: ChoiceProps) {
  const teachers = useDirectory('teachers');
  const options = useMemo<PickerOption[]>(
    () =>
      (teachers.data?.items ?? [])
        .filter(({ deletedAt }) => !deletedAt)
        .map((t) => ({ value: t.id, label: `${t.firstName} ${t.lastName}`, hint: t.email })),
    [teachers.data],
  );
  return (
    <RemotePicker
      {...field}
      label="Enseignant"
      required
      source={teachers}
      options={options}
      placeholder="Choisir…"
      emptyPlaceholder="Aucun enseignant"
      loadError="Impossible de charger les enseignants."
    />
  );
}

function SubjectPicker(field: ChoiceProps) {
  const subjects = useSubjects();
  const options = useMemo<PickerOption[]>(
    () =>
      subjects.data
        ? [EVERY_SUBJECT, ...subjects.data.items.map(({ name }) => ({ value: name, label: name }))]
        : [],
    [subjects.data],
  );
  return (
    <RemotePicker
      {...field}
      label="Matière"
      source={subjects}
      options={options}
      emptyPlaceholder={EVERY_SUBJECT.label}
      loadError="Impossible de charger les matières."
    />
  );
}
