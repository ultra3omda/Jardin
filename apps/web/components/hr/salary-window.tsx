'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { CrudModal } from '@/components/crud/crud-modal';
import { AmountField, TextField } from '@/components/crud/form-fields';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import {
  changeSalary,
  HR_KEY,
  removeSalaryChange,
  type ContractSalaryStep,
  type EmploymentContract,
} from '@/lib/api/hr';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';
import { salaryChangeSchema, type SalaryChangeValues } from '@/lib/validation/contract.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { useContractPay } from './contract-text';

interface Props {
  contract: EmploymentContract;
  onClose: () => void;
}

/** What the contract paid, pays and will pay, and the day a new salary starts. */
export function SalaryWindow({ contract, onClose }: Props) {
  const t = useTranslations('hr.contracts');
  const { steps, adding, removing, add, remove } = useSalaries(contract, onClose);
  const isBusy = adding.isPending || removing.isPending;
  return (
    <CrudModal
      open
      title={t('changeSalary')}
      description={contract.employeeName}
      onClose={onClose}
      dismissible={false}
      isBusy={isBusy}
    >
      <div className="space-y-4">
        <Salaries contract={contract} steps={steps} disabled={isBusy} onRemove={remove} />
        <NotSaved what={t('salaryNotRemoved')} error={removing.error} />
        <NewSalary
          contract={contract}
          error={adding.error}
          pending={adding.isPending}
          disabled={isBusy}
          onSubmit={add}
          onCancel={onClose}
        />
      </div>
    </CrudModal>
  );
}

function useSalaries({ id, salarySteps }: EmploymentContract, onClose: () => void) {
  const t = useTranslations('hr.contracts');
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  // The window was opened with the contract of that moment: what is removed since leaves this list.
  const [steps, setSteps] = useState(salarySteps);
  const refresh = () => queryClient.invalidateQueries({ queryKey: HR_KEY });
  const adding = useMutation({
    mutationFn: (values: SalaryChangeValues) => changeSalary(requireToken(token), id, values),
    onSuccess: async () => {
      await refresh();
      toast.success(t('salaryChanged'));
      onClose();
    },
  });
  const removing = useMutation({
    mutationFn: (stepId: string) => removeSalaryChange(requireToken(token), id, stepId),
    onSuccess: async (_answer, stepId) => {
      setSteps((before) => before.filter((step) => step.id !== stepId));
      toast.success(t('salaryRemoved'));
      await refresh();
    },
  });
  return {
    steps,
    adding,
    removing,
    add: useSendOnce(adding.mutateAsync),
    remove: useSendOnce(removing.mutateAsync),
  };
}

interface SalariesProps {
  contract: EmploymentContract;
  steps: readonly ContractSalaryStep[];
  disabled: boolean;
  onRemove: (stepId: string) => void;
}

function Salaries({ contract, steps, disabled, onRemove }: SalariesProps) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { day } = useFormats();
  const pay = useContractPay();
  return (
    <section aria-label={t('contracts.salaries')}>
      <h3 className="text-base font-semibold text-foreground">{t('contracts.salaries')}</h3>
      <ul className="mt-1 divide-y divide-hairline">
        <li className="flex min-h-11 items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{t('contracts.atStart')}</span>
          <span className="tabular-nums">{pay(contract, contract.baseSalary)}</span>
        </li>
        {steps.map((step) => {
          const since = t('days.since', { day: day(step.effectiveOn) });
          return (
            <li key={step.id} className="flex min-h-11 items-center gap-3 text-sm">
              <span className="flex-1 text-muted-foreground first-letter:capitalize">{since}</span>
              <span className="tabular-nums">{pay(contract, step.baseSalary)}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-me-3"
                aria-label={tCommon('labelled', { label: tCommon('remove'), value: since })}
                disabled={disabled}
                onClick={() => onRemove(step.id)}
              >
                {tCommon('remove')}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface NewSalaryProps {
  contract: EmploymentContract;
  error: Error | null;
  pending: boolean;
  disabled: boolean;
  onSubmit: (values: SalaryChangeValues) => void;
  onCancel: () => void;
}

function NewSalary({ contract, error, pending, disabled, onSubmit, onCancel }: NewSalaryProps) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const form = useForm<SalaryChangeValues>({
    resolver: useSchemaResolver(salaryChangeSchema(useTranslations('hr.problems'), contract)),
    defaultValues: { effectiveOn: '' },
  });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <AmountField
          name="baseSalary"
          label={t('inDinars', {
            label: t(contract.payBasis === 'HOURLY' ? 'contracts.newRate' : 'contracts.newSalary'),
          })}
          required
        />
        <TextField name="effectiveOn" type="date" label={t('contracts.effectiveOn')} required />
        <p className="text-sm text-muted-foreground">{t('contracts.salaryHint')}</p>
        <NotSaved what={t('contracts.salaryNotChanged')} error={error} />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={disabled}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={pending} disabled={disabled}>
            {tCommon('save')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
