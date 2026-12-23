'use client';

import { ClassOptions } from '@/components/students/class-options';
import { MAX_SEARCH_LENGTH, type StudentPages } from '@/components/students/use-student-pages';
import { useClasses } from '@/lib/api/classes';
import { WITHOUT_CLASS } from '@/lib/api/students';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

export const FILTER = 'h-10 rounded-md border border-input bg-background px-3 text-sm';

/** Looks for a name in the whole school, not only on the page being shown. */
export function StudentSearch({ typed, setTyped }: Pick<StudentPages, 'typed' | 'setTyped'>) {
  const { student } = useSchoolTerms();
  return (
    <input
      type="search"
      value={typed}
      onChange={(e) => setTyped(e.target.value)}
      maxLength={MAX_SEARCH_LENGTH}
      placeholder="Rechercher par nom ou prénom…"
      className={`${FILTER} w-full max-w-md`}
      aria-label={`Rechercher un ${student.toLowerCase()}`}
    />
  );
}

/** Keeps the pupils of one class, or those who have none. */
export function ClassFilter({ filter, narrow }: Pick<StudentPages, 'filter' | 'narrow'>) {
  const terms = useSchoolTerms();
  const { data: classes = [] } = useClasses();
  return (
    <select
      value={filter.classId}
      onChange={(e) => narrow({ classId: e.target.value })}
      aria-label={`Filtrer par ${terms.class.toLowerCase()}`}
      className={FILTER}
    >
      <option value="">{terms.isKindergarten ? 'Tous les groupes' : 'Toutes les classes'}</option>
      <option value={WITHOUT_CLASS}>Sans {terms.class.toLowerCase()}</option>
      <ClassOptions classes={classes} />
    </select>
  );
}
