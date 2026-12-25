'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { ApiError } from '@/lib/api/api-error';
import type { SchoolClass } from '@/lib/api/classes';
import type { FeeType } from '@/lib/api/fees';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { levelAmong, levelsOf } from '@/lib/school/class-levels';
import {
  NOTHING_CHOSEN,
  type AssignFeeValues,
  type TypedAssignFee,
} from '@/lib/validation/fees.schemas';

import { FeeOptions } from '../../_components/fee-options';
import { AmountFields } from './amount-fields';
import { proposedSchedule } from './proposed-schedule';
import { TargetFields } from './target-fields';

export type AssignFeeForm = UseFormReturn<TypedAssignFee, unknown, AssignFeeValues>;
type Field = keyof TypedAssignFee;

/** What is wrong with a field: a rule of the form, or a refusal of the API that is about it. */
export type ProblemOf = (field: Field) => string | undefined;

/** The field that each refusal is about. The others are about the whole. */
const FIELD_OF_REFUSAL: Partial<Record<string, Field>> = {
  FEE_TYPE_NOT_FOUND: 'feeTypeId',
  FEE_TYPE_INACTIVE: 'feeTypeId',
  FEE_TARGET_REQUIRED: 'chosen',
  FEE_NO_STUDENT: 'chosen',
  FEE_YEAR_MISMATCH: 'chosen',
  CLASS_NOT_FOUND: 'chosen',
  FEE_AMOUNT_TOO_HIGH: 'amount',
  FEE_SCHEDULE_TOO_LONG: 'installments',
  FEE_DUE_DATE_TOO_FAR: 'firstDueDate',
  FEE_ADVANCE_EXCEEDS_AMOUNT: 'advanceAmount',
};

interface Props {
  form: AssignFeeForm;
  /** Those that are offered. */
  fees: FeeType[];
  classes: SchoolClass[];
  /** The button that led back here is gone: the focus goes to the first field. */
  takesFocus: boolean;
  isPending: boolean;
  error: Error | null;
  onSubmit: () => void;
}

/** Which fee, for whom, how much and when. The rest is proposed once the fee is known. */
export function AssignForm(props: Props) {
  const { form, fees, classes, takesFocus, isPending, error, onSubmit } = props;
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { problemOf, failure } = useProblems(form, error);
  const fee = fees.find(({ id }) => id === form.watch('feeTypeId'));
  useEffect(() => {
    if (takesFocus) form.setFocus('feeTypeId');
  }, [form, takesFocus]);
  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="max-w-2xl space-y-4 rounded-xl border bg-card p-6"
    >
      <FeeField form={form} fees={fees} classes={classes} problem={problemOf('feeTypeId')} />
      {fee && (
        <>
          <TargetFields form={form} fee={fee} classes={classes} problem={problemOf('chosen')} />
          <AmountFields form={form} fee={fee} problemOf={problemOf} />
        </>
      )}
      <NotSaved what={t('give.notChecked')} error={failure} />
      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {tCommon(isPending ? 'pleaseWait' : 'continue')}
        </Button>
      </div>
    </form>
  );
}

function useProblems({ formState }: AssignFeeForm, error: Error | null) {
  const errorMessage = useErrorMessage();
  const refused =
    error instanceof ApiError && error.code ? FIELD_OF_REFUSAL[error.code] : undefined;
  const problemOf: ProblemOf = (field) =>
    formState.errors[field]?.message ?? (refused === field ? errorMessage(error) : undefined);
  return { problemOf, failure: refused ? null : error };
}

interface FeeFieldProps extends Pick<Props, 'form' | 'fees' | 'classes'> {
  problem?: string;
}

function FeeField({ form, fees, classes, problem }: FeeFieldProps) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const { today } = useSchoolClock();
  /** Another fee has its own amounts, its own year and its own classes. */
  const propose = (feeTypeId: string) => {
    const fee = fees.find(({ id }) => id === feeTypeId);
    if (!fee) return form.reset(NOTHING_CHOSEN);
    const { firstDueDate, installments } = proposedSchedule(fee, today());
    const level = levelAmong(levelsOf(classes, fee.schoolYear), fee.level);
    return form.reset({
      ...NOTHING_CHOSEN,
      feeTypeId,
      target: level ? 'level' : 'class',
      chosen: level,
      firstDueDate,
      installments: String(installments),
    });
  };
  const describe = ({ name, recurrence, defaultAmount }: FeeType) =>
    tCommon('labelled', {
      label: name,
      value: t(`amountPer.${recurrence}`, { amount: money(defaultAmount) }),
    });
  return (
    <FormField label={t('fee')} error={problem}>
      <select
        required
        className={SELECT_CLASS}
        {...form.register('feeTypeId', { onChange: (event) => propose(event.target.value) })}
      >
        <option value="">{tCommon('choose')}</option>
        <FeeOptions fees={fees} describe={describe} />
      </select>
    </FormField>
  );
}
