'use client';

import { useTranslations } from 'next-intl';
import type { ControllerRenderProps, UseFormRegisterReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import type { EvaluationDetailsValues } from '@/lib/validation/gradebook.schemas';

type DetailName = keyof EvaluationDetailsValues;
/** The same for a new test, whose form asks for more. */
type Scale = Pick<
  ControllerRenderProps<EvaluationDetailsValues, 'maxScore'>,
  'name' | 'value' | 'onChange' | 'onBlur' | 'ref'
>;

interface EvaluationDetailsFieldsProps {
  fields: Record<'title' | 'date', UseFormRegisterReturn> & { maxScore: Scale };
  errors: Partial<Record<DetailName, { message?: string }>>;
  dateHint?: string;
  /** Why the scale cannot change any more, when it cannot. */
  scaleLock?: string;
}

/** What a new test and a corrected one both ask: a title, a date and a scale. */
export function EvaluationDetailsFields({
  fields,
  errors,
  dateHint,
  scaleLock,
}: EvaluationDetailsFieldsProps): JSX.Element {
  const t = useTranslations('evaluations');
  const tField = useTranslations('fields');
  return (
    <>
      <FormField label={tField('title')} error={errors.title?.message}>
        <Input required placeholder={t('titleExample')} {...fields.title} />
      </FormField>
      <FormField label={tField('date')} hint={dateHint} error={errors.date?.message}>
        <Input required type="date" {...fields.date} />
      </FormField>
      <FormField
        label={t('scale')}
        hint={scaleLock ?? t('scaleHint')}
        error={errors.maxScore?.message}
      >
        <NumberInput
          required
          readOnly={Boolean(scaleLock)}
          className="read-only:border-hairline read-only:bg-sunken"
          {...fields.maxScore}
        />
      </FormField>
    </>
  );
}
