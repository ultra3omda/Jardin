'use client';

import { ClassOptions } from '@/components/students/class-options';
import { MAX_SEARCH_LENGTH, type StudentPages } from '@/components/students/use-student-pages';
import { useClasses } from '@/lib/api/classes';
import { WITHOUT_CLASS } from '@/lib/api/students';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export const FILTER = 'h-10 rounded-md border border-input bg-background px-3 text-sm';

/** Looks for a name in the whole school, not only on the page being shown. */
export function StudentSearch({ typed, setTyped }: Pick<StudentPages, 'typed' | 'setTyped'>) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  return (
    <input
      type="search"
      value={typed}
      onChange={(e) => setTyped(e.target.value)}
      maxLength={MAX_SEARCH_LENGTH}
      placeholder={t('searchByName')}
      className={`${FILTER} w-full max-w-md`}
      aria-label={tFields('searchStudent')}
    />
  );
}

/** Keeps the pupils of one class, or those who have none. */
export function ClassFilter({ filter, narrow }: Pick<StudentPages, 'filter' | 'narrow'>) {
  const t = useSchoolTexts('students');
  const { data: classes = [] } = useClasses();
  return (
    <select
      value={filter.classId}
      onChange={(e) => narrow({ classId: e.target.value })}
      aria-label={t('filterByClass')}
      className={FILTER}
    >
      <option value="">{t('allClasses')}</option>
      <option value={WITHOUT_CLASS}>{t('withoutClass')}</option>
      <ClassOptions classes={classes} />
    </select>
  );
}
