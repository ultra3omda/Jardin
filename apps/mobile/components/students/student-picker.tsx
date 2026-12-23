import { useMemo } from 'react';

import { useStudentDirectory } from '@/lib/api/student-directory';
import { RemotePicker } from './remote-picker';

interface StudentPickerProps {
  value: string;
  onChange: (studentId: string) => void;
  required?: boolean;
  error?: string;
  placeholder?: string;
}

/** Chooses one pupil among all those the account may see. Asks for them once on screen. */
export function StudentPicker({ placeholder = 'Choisir un élève…', ...field }: StudentPickerProps) {
  const directory = useStudentDirectory();
  const options = useMemo(
    () =>
      (directory.data ?? []).map((student) => ({
        value: student.id,
        label: `${student.lastName} ${student.firstName}`,
        hint: student.className ?? undefined,
      })),
    [directory.data],
  );

  return (
    <RemotePicker
      {...field}
      label="Élève"
      source={directory}
      options={options}
      placeholder={placeholder}
      emptyPlaceholder="Aucun élève"
      emptyText="Aucun élève ne correspond."
      loadError="Impossible de charger les élèves."
    />
  );
}
