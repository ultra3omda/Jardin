'use client';

import { useTranslations } from 'next-intl';
import { useController } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { ClassOptions } from '@/components/students/class-options';
import { Select } from '@/components/ui/select';
import { Link } from '@/i18n/routing';
import { useClasses } from '@/lib/api/classes';
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { classesToJoin } from '@/lib/school/class-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';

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
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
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
        label={tFields('class')}
        error={fieldState.error?.message}
        hint={hasLeft ? t('noClassAnyMore') : moveHint(t, present, next)}
      >
        <Select required={isEnrolment} disabled={hasLeft} {...field}>
          <option value="">{isEnrolment ? tCommon('choose') : t('withoutClass')}</option>
          {present && !isPresentListed && <option value={present.id}>{present.name}</option>}
          <ClassOptions classes={offered} />
        </Select>
      </FormField>
      {classes?.length === 0 && (
        <p className="mt-1 text-sm text-muted-foreground">
          <Link href="/classes" className="font-semibold text-primary underline underline-offset-2">
            {t('firstClass')}
          </Link>
        </p>
      )}
    </div>
  );
}

/** Which class the pupil leaves, and for which one, before it is saved. */
function moveHint(
  t: TextsOf<'students'>,
  present: PresentClass | null | undefined,
  next: PresentClass | undefined,
): string | undefined {
  if (!present || present.id === next?.id) return undefined;
  const from = present.name;
  return next ? t('leavesFor', { from, to: next.name }) : t('leaves', { from });
}
