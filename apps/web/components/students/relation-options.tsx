'use client';

import { useTranslations } from 'next-intl';

import type { RelationType } from '@/lib/api/parent-relations';

const RELATIONS: RelationType[] = ['MOTHER', 'FATHER', 'LEGAL_GUARDIAN', 'OTHER'];

/** The `<option>`s of a `<select>` that asks who somebody is to the child. */
export function RelationOptions() {
  const t = useTranslations('students.relations');
  return (
    <>
      {RELATIONS.map((relation) => (
        <option key={relation} value={relation}>
          {t(relation)}
        </option>
      ))}
    </>
  );
}
