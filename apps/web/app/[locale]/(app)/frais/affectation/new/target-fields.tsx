'use client';

import { useTranslations } from 'next-intl';

import { FormField } from '@/components/crud/form-page';
import { ClassOptions } from '@/components/students/class-options';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import type { SchoolClass } from '@/lib/api/classes';
import type { FeeType } from '@/lib/api/fees';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { levelsOf } from '@/lib/school/class-levels';

import { YearInText } from '../../_components/fee-cells';
import type { AssignFeeForm } from './assign-form';

interface Props {
  form: AssignFeeForm;
  fee: FeeType;
  classes: SchoolClass[];
  problem?: string;
}

/** Whom the fee is for: a class of its year, or a level that classes of its year have. */
export function TargetFields({ form, fee: { schoolYear }, classes, problem }: Props) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const ofTheYear = classes.filter((each) => each.schoolYear === schoolYear);
  const target = form.watch('target');
  if (ofTheYear.length === 0) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t.rich('give.noClass', { year: () => <YearInText year={schoolYear} /> })}
      </p>
    );
  }
  return (
    <>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">{tField('students')}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {(['class', 'level'] as const).map((each) => (
            <label key={each} className="inline-flex items-center gap-2 text-sm">
              <input
                type="radio"
                value={each}
                className="h-4 w-4 accent-primary"
                {...form.register('target', { onChange: () => form.setValue('chosen', '') })}
              />
              {t(each === 'class' ? 'give.oneClass' : 'give.oneLevel')}
            </label>
          ))}
        </div>
      </fieldset>
      <FormField label={tField(target)} error={problem}>
        <select required className={SELECT_CLASS} {...form.register('chosen')}>
          <option value="">{tCommon('choose')}</option>
          {target === 'class' ? (
            <ClassOptions classes={ofTheYear} />
          ) : (
            levelsOf(ofTheYear, schoolYear).map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))
          )}
        </select>
      </FormField>
    </>
  );
}
