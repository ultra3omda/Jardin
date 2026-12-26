'use client';

import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { ClassOptions } from '@/components/students/class-options';
import { MAX_SEARCH_LENGTH, type StudentPages } from '@/components/students/use-student-pages';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useClasses } from '@/lib/api/classes';
import { WITHOUT_CLASS } from '@/lib/api/students';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** The look of a filter written by hand: the fee pages still use it, until their own wave. */
export const FILTER = 'h-10 rounded-md border border-input bg-background px-3 text-sm';

/** The width of a filter in the line: all of it on a phone, its own beyond. */
export const FILTER_BOX = 'w-full sm:w-auto';

/** Looks for a name in the whole school, not only on the page being shown. */
export function StudentSearch({ typed, setTyped }: Pick<StudentPages, 'typed' | 'setTyped'>) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  return (
    <div className="relative w-full sm:w-80">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        maxLength={MAX_SEARCH_LENGTH}
        placeholder={t('searchByName')}
        className="ps-10"
        aria-label={tFields('searchStudent')}
      />
    </div>
  );
}

/** Keeps the pupils of one class, or those who have none. */
export function ClassFilter({ filter, narrow }: Pick<StudentPages, 'filter' | 'narrow'>) {
  const t = useSchoolTexts('students');
  const { data: classes = [] } = useClasses();
  return (
    <Select
      value={filter.classId}
      onChange={(e) => narrow({ classId: e.target.value })}
      aria-label={t('filterByClass')}
      boxClassName={FILTER_BOX}
    >
      <option value="">{t('allClasses')}</option>
      <option value={WITHOUT_CLASS}>{t('withoutClass')}</option>
      <ClassOptions classes={classes} />
    </Select>
  );
}

type Narrowing = Pick<StudentPages, 'filter' | 'narrow' | 'setTyped'>;

/** What narrows the list, each as a chip that one click takes away. Nothing for the whole school. */
export function ActiveFilters({ filter, narrow, setTyped }: Narrowing) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const { data: classes = [] } = useClasses();
  const className =
    filter.classId === WITHOUT_CLASS
      ? t('withoutClass')
      : classes.find(({ id }) => id === filter.classId)?.name;

  const chips = [
    filter.search && {
      id: 'search',
      name: filter.search,
      icon: <Search className="h-4 w-4 shrink-0" aria-hidden="true" />,
      remove: () => {
        setTyped('');
        narrow({ search: '' });
      },
    },
    className && {
      id: 'class',
      name: tCommon('labelled', { label: tFields('class'), value: className }),
      remove: () => narrow({ classId: '' }),
    },
    filter.status !== 'ACTIVE' && {
      id: 'status',
      name: t(`statuses.${filter.status}`),
      remove: () => narrow({ status: 'ACTIVE' }),
    },
  ].filter((chip) => typeof chip === 'object');

  if (chips.length === 0) return null;
  return (
    <ul aria-label={t('activeFilters')} className="flex flex-wrap gap-2">
      {chips.map(({ id, ...chip }) => (
        <li key={id}>
          <FilterChip {...chip} />
        </li>
      ))}
    </ul>
  );
}

interface FilterChipProps {
  name: string;
  icon?: ReactNode;
  remove: () => void;
}

function FilterChip({ name, icon, remove }: FilterChipProps) {
  const t = useTranslations('common');
  return (
    <button
      type="button"
      onClick={remove}
      aria-label={t('removeFilter', { name })}
      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full bg-sunken pe-3 ps-4 text-sm font-medium text-foreground ring-offset-background hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {icon}
      <span className="min-w-0 break-words text-start">{name}</span>
      <X className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}
