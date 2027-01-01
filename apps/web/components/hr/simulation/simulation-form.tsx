'use client';

import { simulationMonths } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useEffect, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { AmountField, SelectField, TextField } from '@/components/crud/form-fields';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import {
  paySimulationSchema,
  type PaySimulationValues,
} from '@/lib/validation/pay-simulation.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { FamilyFields, TaxRegimeField, YesOrNoField } from '../family-fields';

interface Props {
  typed: Partial<PaySimulationValues>;
  today: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notDone: ReactNode;
  onSubmit: (values: PaySimulationValues) => void;
  onCancel: () => void;
}

export function SimulationForm({ typed, today, pending, notDone, onSubmit, onCancel }: Props) {
  const t = useTranslations('paySimulation');
  const tCommon = useTranslations('common');
  const schema = paySimulationSchema(
    useTranslations('hr.problems'),
    useTranslations('paySimulation.problems'),
    today,
  );
  const form = useForm<PaySimulationValues>({
    resolver: useSchemaResolver(schema),
    defaultValues: typed,
  });
  const { setFocus } = form;
  // Also when coming back from the result, whose button is gone.
  useEffect(() => setFocus('period'), [setFocus]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <Pay today={today} />
        <Group title={t('groups.family')}>
          <FamilyFields control={form.control} />
        </Group>
        <Group title={t('groups.status')}>
          <YesOrNoField name="isCnssLiable" label={t('fields.isCnssLiable')} />
          <TaxRegimeField />
        </Group>
        {notDone}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={pending}>
            {t('calculate')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

function Pay({ today }: { today: string }) {
  const t = useTranslations('paySimulation');
  const tHr = useTranslations('hr');
  const { first, last } = simulationMonths(today);
  const inDinars = (label: string) => tHr('inDinars', { label });
  return (
    <Group title={t('groups.pay')}>
      <TextField
        name="period"
        type="month"
        placeholder="2027-01"
        min={first}
        max={last}
        label={tHr('payslips.month')}
        required
      />
      <SelectField
        name="isPaidNextMonth"
        label={t('fields.isPaidNextMonth')}
        hint={t('hints.isPaidNextMonth')}
      >
        <option value="no">{t('paid.sameMonth')}</option>
        <option value="yes">{t('paid.nextMonth')}</option>
      </SelectField>
      <AmountField name="monthlySalary" label={inDinars(t('fields.monthlySalary'))} required />
      <AmountField
        name="allowances"
        label={inDinars(t('fields.allowances'))}
        hint={t('hints.allowances')}
      />
      <AmountField
        name="exceptionalPay"
        label={inDinars(t('fields.exceptionalPay'))}
        hint={t('hints.exceptionalPay')}
      />
      <AmountField
        name="exemptPay"
        label={inDinars(t('fields.exemptPay'))}
        hint={t('hints.exemptPay')}
      />
    </Group>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 font-semibold text-foreground">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
