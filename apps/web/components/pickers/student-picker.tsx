'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { forwardRef, useState } from 'react';

import { searchStudents, useStudentDirectory } from '@/lib/api/student-directory';
import { getStudent } from '@/lib/api/students';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { Combobox, type ComboboxFieldProps } from './combobox';

/** A longer list means the search is too vague: better to type one more letter than to scroll. */
const MAX_RESULTS = 50;
const MIN_LETTERS = 2;

interface Props extends ComboboxFieldProps {
  /** Selected student id (controlled). */
  value: string;
  onChange: (studentId: string) => void;
  placeholder?: string;
}

/**
 * Searchable student picker (combobox). Replaces raw "ID élève" text inputs.
 * Type to search by name; pick from results. Value is the student id.
 */
export const StudentPicker = forwardRef<HTMLButtonElement, Props>(function StudentPicker(
  { value, onChange, placeholder, ...field },
  ref,
) {
  const t = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const accessToken = useAuthStore((s) => s.accessToken);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const typed = search.trim();

  const directory = useStudentDirectory({ enabled: open || !!value });
  const results = searchStudents(directory.data ?? [], typed).slice(0, MAX_RESULTS);

  // Resolve the label of the currently selected student (so the closed control
  // shows a name, not an opaque id). The directory only holds current pupils:
  // someone who has left since is read on their own.
  const inDirectory = directory.data?.find((s) => s.id === value);
  const formerQuery = useQuery({
    queryKey: ['student', value],
    queryFn: () => getStudent(requireToken(accessToken), value),
    enabled: !!accessToken && !!value && !directory.isLoading && !inDirectory,
  });
  const selected = inDirectory ?? formerQuery.data;

  function messageInsteadOfResults(): string | undefined {
    if (typed.length < MIN_LETTERS) return t('errors.tooShort', { count: MIN_LETTERS });
    if (directory.isLoading) return tCommon('searching');
    if (directory.isError) return t('studentsNotLoaded');
    return results.length === 0 ? t('noStudentNamed', { text: typed }) : undefined;
  }

  return (
    <Combobox
      {...field}
      ref={ref}
      value={value}
      onChange={onChange}
      valueLabel={selected ? `${selected.firstName} ${selected.lastName}` : t('chosenStudent')}
      placeholder={placeholder ?? `${t('searchStudent')}…`}
      open={open}
      onOpenChange={setOpen}
      list={{
        search,
        onSearchChange: setSearch,
        searchLabel: t('searchStudent'),
        options: results.map((s) => ({
          value: s.id,
          label: `${s.firstName} ${s.lastName}`,
          hint: s.className ?? undefined,
        })),
        message: messageInsteadOfResults(),
        onRetry: directory.isError ? directory.refetch : undefined,
      }}
    />
  );
});
