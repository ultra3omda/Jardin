'use client';

import type { UseFormRegisterReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import type { EvaluationDetailsValues } from '@/lib/validation/gradebook.schemas';

type DetailName = keyof EvaluationDetailsValues;

interface EvaluationDetailsFieldsProps {
  fields: Record<DetailName, UseFormRegisterReturn>;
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
  return (
    <>
      <FormField label="Titre" error={errors.title?.message}>
        <Input required placeholder="Contrôle du chapitre 3" {...fields.title} />
      </FormField>
      <FormField label="Date" hint={dateHint} error={errors.date?.message}>
        <Input required type="date" {...fields.date} />
      </FormField>
      <FormField
        label="Barème"
        hint={scaleLock ?? 'La note la plus haute possible : 10, 20, 40…'}
        error={errors.maxScore?.message}
      >
        <Input
          required
          type="number"
          step="any"
          readOnly={Boolean(scaleLock)}
          className="read-only:bg-muted"
          {...fields.maxScore}
        />
      </FormField>
    </>
  );
}
