import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { PickerOption } from '@klasso/ui-mobile';
import { RemotePicker } from '@/components/students/remote-picker';
import { useDirectory } from '@/lib/api/staff';
import { useSubjects } from '@/lib/api/subjects';

interface ChoiceProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** What choosing nothing means. Left out when a choice has to be made. */
  nothing?: string;
}

/** The teachers who can be given a class or a lesson: those whose account is open. */
export function TeacherPicker({ nothing, ...field }: ChoiceProps) {
  const { t } = useTranslation();
  const teachers = useDirectory('teachers');
  const options = useMemo<PickerOption[] | undefined>(
    () =>
      teachers.data?.items
        .filter(({ deletedAt }) => !deletedAt)
        .map(({ id, firstName, lastName, email }) => ({
          value: id,
          label: `${firstName} ${lastName}`,
          hint: email,
        })),
    [teachers.data],
  );
  return (
    <RemotePicker
      {...field}
      label={t('fields.teacher')}
      required={!nothing}
      source={teachers}
      options={withNothing(options, nothing)}
      placeholder={t('fields.choose')}
      emptyPlaceholder={t('fields.noTeacher')}
      loadError={t('fields.teachersNotLoaded')}
    />
  );
}

/** The subjects of the school, by the name that is written on the timetable. */
export function SubjectPicker({ nothing, ...field }: ChoiceProps) {
  const { t } = useTranslation();
  const subjects = useSubjects();
  const options = useMemo<PickerOption[] | undefined>(
    () => subjects.data?.items.map(({ name }) => ({ value: name, label: name })),
    [subjects.data],
  );
  return (
    <RemotePicker
      {...field}
      label={t('fields.subject')}
      required={!nothing}
      source={subjects}
      options={withNothing(options, nothing)}
      placeholder={t('fields.choose')}
      emptyPlaceholder={t('fields.noSubject')}
      loadError={t('fields.subjectsNotLoaded')}
    />
  );
}

/** No option at all until the answer of the school: a failure is not an empty school. */
function withNothing(options: PickerOption[] | undefined, nothing?: string): PickerOption[] {
  if (!options) return [];
  return nothing ? [{ value: '', label: nothing }, ...options] : options;
}
