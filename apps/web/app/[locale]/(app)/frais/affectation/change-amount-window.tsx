'use client';

import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { WriteFailed } from '@/components/crud/write-failed';
import { AmountInput } from '@/components/ui/amount-input';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import type { FeeInvoices } from '@/lib/api/fee-invoices';
import { changeFeeAmount, refusalDetail, useFeeWrite, type FeeAssignment } from '@/lib/api/fees';
import { sumOf } from '@/lib/billing/parent-stats';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import { feeTotalSchema, type FeeTotalValues } from '@/lib/validation/fees.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { YearInText } from '../_components/fee-cells';
import { InstalmentTable, stateOf } from './instalment-table';
import { linksTo } from './invoice-links';

interface Props {
  assignment: FeeAssignment;
  onClose: () => void;
}

/** Another amount for one pupil: a discount, a scholarship, or a mistake put right. */
export function ChangeAmountWindow({ assignment, onClose }: Props) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { studentName, feeName, schoolYear } = assignment;
  const { control, save, isPending, problem, failure } = useNewTotal(assignment, onClose);
  const hint = useHint(assignment);
  return (
    <Modal
      open
      size="lg"
      title={t('change.action')}
      description={
        <>
          {t('change.whose', { student: studentName, fee: feeName })}{' '}
          <YearInText year={schoolYear} />
        </>
      }
      onClose={onClose}
      dismissible={false}
      isBusy={isPending}
    >
      <form noValidate onSubmit={save} className="space-y-4">
        <Controller
          control={control}
          name="totalAmount"
          render={({ field }) => (
            <FormField label={t('change.total')} hint={hint} error={problem}>
              <AmountInput required {...field} />
            </FormField>
          )}
        />
        <Schedule assignment={assignment} />
        <WriteFailed what={t('change.notDone')} maybe={t('change.maybeDone')} error={failure} />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={isPending}>
            {tCommon(isPending ? 'saving' : 'save')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

/** Otherwise the same total is worth saving: what is missing goes back into the instalments. */
const addsUp = ({ totalAmount, installments }: FeeAssignment): boolean =>
  sumOf(installments.map(({ amount }) => amount)) === totalAmount;

function useNewTotal(assignment: FeeAssignment, onDone: () => void) {
  const t = useSchoolTexts('fees');
  const toast = useToast();
  // The list is read again behind the window: a colleague may have given a discount since.
  const [opened] = useState(assignment.totalAmount);
  const { control, handleSubmit, formState } = useForm<FeeTotalValues>({
    resolver: useSchemaResolver(feeTotalSchema),
    defaultValues: { totalAmount: opened },
  });
  const { mutate, isIdle, isPending, error } = useFeeWrite(changeFeeAmount);
  const save = handleSubmit((values) => {
    // After a first try, its answer may be lost: another amount than this one may be saved.
    if (isIdle && values.totalAmount === opened && addsUp(assignment)) return onDone();
    mutate(
      { id: assignment.id, ...values },
      {
        onSuccess: () => {
          toast.success(t('change.done'));
          onDone();
        },
      },
    );
  });
  const tooLow = refusalDetail<UnderInvoicedProps>(error, 'FEE_AMOUNT_BELOW_INVOICED');
  const problem: ReactNode =
    formState.errors.totalAmount?.message ?? (tooLow && <UnderInvoiced {...tooLow} />);
  return { control, save, isPending, problem, failure: tooLow ? null : error };
}

interface UnderInvoicedProps extends Pick<FeeInvoices, 'invoices' | 'lowestAmount'> {
  invoicedAmount: number;
}

/** What is invoiced cannot change: which invoices to cancel first, and how low it can go then. */
function UnderInvoiced({ invoicedAmount, invoices, lowestAmount }: UnderInvoicedProps) {
  const t = useSchoolTexts('fees');
  const { money } = useFormats();
  const invoiced = money(invoicedAmount);
  const unpaid = invoices.filter(({ canBeCancelled }) => canBeCancelled);
  if (unpaid.length === 0) return <>{t('change.tooLow', { amount: invoiced })}</>;
  const lowest = money(lowestAmount);
  return <>{t.rich('change.cancelFirst', { ...linksTo(unpaid), invoiced, lowest })}</>;
}

/** What cannot change, and where the difference goes. */
function useHint({ installments }: FeeAssignment): string {
  const t = useSchoolTexts('fees');
  const { money } = useFormats();
  const invoiced = installments
    .filter((each) => stateOf(each) !== 'free')
    .reduce((sum, { amount }) => sum + amount, 0);
  return invoiced > 0 ? t('change.hintInvoiced', { amount: money(invoiced) }) : t('change.hint');
}

function Schedule({ assignment }: Pick<Props, 'assignment'>) {
  const t = useSchoolTexts('fees');
  const { money } = useFormats();
  const { installments, totalAmount, untrackedAdvance: advance } = assignment;
  return (
    <>
      {advance > 0 && (
        <p className="text-sm">
          {t('change.advanceOff', {
            amount: money(advance),
            without: money(totalAmount - advance),
          })}
        </p>
      )}
      {installments.length > 0 ? (
        <InstalmentTable label={t('instalments.title')} instalments={installments} />
      ) : (
        <p className="text-sm text-muted-foreground">{t('instalments.none')}</p>
      )}
    </>
  );
}
