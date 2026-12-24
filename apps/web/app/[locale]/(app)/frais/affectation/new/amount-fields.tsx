'use client';

import { FormField } from '@/components/crud/form-page';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import type { FeeRecurrence, FeeType } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import type { AssignFeeForm, ProblemOf } from './assign-form';
import { MOST_INSTALMENTS } from './proposed-schedule';

/** The amount of a fee that comes back is for one period; the others are shared out. */
const COUNTED = {
  ONCE: 'give.parts',
  MONTHLY: 'give.months',
  TERM: 'give.terms',
  YEARLY: 'give.parts',
} as const satisfies Record<FeeRecurrence, string>;

const AMOUNT = { inputMode: 'decimal', autoComplete: 'off' } as const;

interface Props {
  form: AssignFeeForm;
  fee: FeeType;
  problemOf: ProblemOf;
}

/** How much, how many times, from when, and what is collected at registration. */
export function AmountFields({ form, fee, problemOf }: Props) {
  const t = useSchoolTexts('fees');
  const { money } = useFormats();
  const { recurrence, defaultAmount } = fee;
  const counts = Array.from({ length: MOST_INSTALMENTS[recurrence] }, (_, index) => index + 1);
  const isRepeated = form.watch('installments') !== '1';
  const rhythm = t(recurrence === 'TERM' ? 'give.everyTerm' : 'give.everyMonth');
  return (
    <>
      <FormField
        label={t(`amountFor.${recurrence}`)}
        hint={t('give.amountHint', { amount: money(defaultAmount) })}
        error={problemOf('amount')}
      >
        <Input {...AMOUNT} {...form.register('amount')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t(COUNTED[recurrence])} error={problemOf('installments')}>
          <select className={SELECT_CLASS} {...form.register('installments')}>
            {counts.map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label={t('give.firstDue')}
          hint={isRepeated ? rhythm : undefined}
          error={problemOf('firstDueDate')}
        >
          <Input type="date" required {...form.register('firstDueDate')} />
        </FormField>
      </div>
      <FormField
        label={t('give.advance')}
        hint={t('give.advanceHint')}
        error={problemOf('advanceAmount')}
      >
        <Input {...AMOUNT} {...form.register('advanceAmount')} />
      </FormField>
    </>
  );
}
