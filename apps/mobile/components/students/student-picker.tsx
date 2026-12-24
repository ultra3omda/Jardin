import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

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
export function StudentPicker({ placeholder, ...field }: StudentPickerProps) {
  const { t } = useTranslation();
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
      label={t('fields.student')}
      source={directory}
      options={options}
      placeholder={placeholder ?? t('fields.chooseStudent')}
      emptyPlaceholder={t('students.none')}
      emptyText={t('fields.noStudentFound')}
      loadError={t('fields.studentsNotLoaded')}
    />
  );
}
