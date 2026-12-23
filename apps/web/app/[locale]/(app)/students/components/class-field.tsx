'use client';

import type { Route } from 'next';
import { useController } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { ClassOptions } from '@/components/students/class-options';
import { Link } from '@/i18n/routing';
import { useClasses } from '@/lib/api/classes';
import { classesToJoin } from '@/lib/school/class-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { useSchoolTerms, type SchoolTerms } from '@/lib/school/use-school-terms';

import { SELECT } from './student-fields';

interface PresentClass {
  id: string;
  name: string;
}

interface Props {
  /** For a pupil of the school: the class they are in today, `null` when they have none. */
  present?: PresentClass | null;
  /** Somebody who left has no class any more. */
  hasLeft?: boolean;
}

/** The class of a pupil. Whoever is in a class whose year is over still sees it, to leave it. */
export function ClassField({ present, hasLeft = false }: Props) {
  const terms = useSchoolTerms();
  const currentYear = useCurrentSchoolYear();
  const { data: classes } = useClasses();
  const { field, fieldState } = useController<{ classId: string }>({ name: 'classId' });

  const open = classesToJoin(classes ?? [], currentYear);
  const offered = (classes ?? []).filter((c) => open.includes(c) || c.id === present?.id);
  const isPresentListed = offered.some((c) => c.id === present?.id);
  const next = offered.find((c) => c.id === field.value);
  const isEnrolment = present === undefined;

  return (
    <div>
      <FormField
        label={terms.class}
        error={fieldState.error?.message}
        hint={hasLeft ? leaverHint(terms) : moveHint(terms, present, next)}
      >
        <select required={isEnrolment} disabled={hasLeft} className={SELECT} {...field}>
          <option value="">{isEnrolment ? '— Choisir —' : 'Non assigné'}</option>
          {present && !isPresentListed && <option value={present.id}>{present.name}</option>}
          <ClassOptions classes={offered} />
        </select>
      </FormField>
      {classes?.length === 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          <Link href={'/classes' as Route} className="text-primary underline">
            Créer la première {terms.class.toLowerCase()}
          </Link>
        </p>
      )}
    </div>
  );
}

function moveHint(
  { student, class: className }: SchoolTerms,
  present: PresentClass | null | undefined,
  next: PresentClass | undefined,
): string | undefined {
  if (!present || present.id === next?.id) return undefined;
  const leaves = `À l’enregistrement, l’${student.toLowerCase()} quitte ${present.name}`;
  return next
    ? `${leaves} pour ${next.name}.`
    : `${leaves} et n’a plus de ${className.toLowerCase()}.`;
}

function leaverHint({ isKindergarten }: SchoolTerms): string {
  return isKindergarten
    ? 'Un enfant parti n’a plus de groupe.'
    : 'Un ancien élève n’a plus de classe.';
}
