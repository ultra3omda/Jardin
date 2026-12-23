'use client';

import { useQuery } from '@tanstack/react-query';
import { forwardRef, useState } from 'react';

import { listStudents, getStudent } from '@/lib/api/students';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { Combobox, type ComboboxFieldProps } from './combobox';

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
  const accessToken = useAuthStore((s) => s.accessToken);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  // Resolve the label of the currently selected student (so the closed control
  // shows a name, not an opaque id).
  const selectedQuery = useQuery({
    queryKey: ['student', value],
    queryFn: () => getStudent(requireToken(accessToken), value),
    enabled: !!accessToken && !!value,
  });

  const resultsQuery = useQuery({
    queryKey: ['students', 'picker', search.trim()],
    queryFn: () => listStudents(requireToken(accessToken), { search: search.trim(), pageSize: 8 }),
    enabled: !!accessToken && open && search.trim().length >= 2,
  });

  const selectedLabel = selectedQuery.data
    ? `${selectedQuery.data.firstName} ${selectedQuery.data.lastName}`
    : '';
  const results = resultsQuery.data?.items ?? [];

  function messageInsteadOfResults(): string | undefined {
    if (search.trim().length < 2) return 'Saisissez au moins 2 caractères.';
    if (resultsQuery.isLoading) return 'Recherche…';
    if (resultsQuery.isError) return 'La recherche a échoué. Réessayez.';
    return results.length === 0 ? `Aucun élève pour « ${search} ».` : undefined;
  }

  return (
    <Combobox
      {...field}
      ref={ref}
      value={value}
      onChange={onChange}
      valueLabel={selectedLabel || 'Élève sélectionné'}
      placeholder={placeholder ?? 'Rechercher un élève…'}
      open={open}
      onOpenChange={setOpen}
      list={{
        search,
        onSearchChange: setSearch,
        searchLabel: 'Rechercher un élève',
        options: results.map((s) => ({
          value: s.id,
          label: `${s.firstName} ${s.lastName}`,
          hint: s.classroom ?? undefined,
        })),
        message: messageInsteadOfResults(),
      }}
    />
  );
});
