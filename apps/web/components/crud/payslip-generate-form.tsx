'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { EmployeeSelect, type EmployeeOption } from '@/components/hr/employee-select';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ModalActions } from '@/components/ui/modal';
import { useSchoolClock } from '@/lib/api/school-clock';
import { newPayslipSchema, type NewPayslipValues } from '@/lib/validation/hr.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export interface PayslipGenerateFormProps {
  /** The month proposed first: `2026-12`. */
  period?: string;
  employees: EmployeeOption[];
  /** Those who left, and may still be paid for a month. */
  formerOf?: (period: string) => EmployeeOption[];
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  onSubmit: (values: NewPayslipValues) => void;
  onCancel: () => void;
}

export function PayslipGenerateForm({
  period = '',
  employees,
  formerOf = () => [],
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: PayslipGenerateFormProps) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const today = useSchoolClock().today();
  const form = useForm<NewPayslipValues>({
    resolver: useSchemaResolver(newPayslipSchema(useTranslations('hr.problems'), today)),
    defaultValues: { period, userId: '' },
  });
  const former = formerOf(form.watch('period'));

  function changePeriod(wanted: string) {
    const chosen = form.getValues('userId');
    form.setValue('period', wanted);
    // Who left is not offered for every month: they must not stay chosen unseen.
    const isOffered = [...employees, ...formerOf(wanted)].some(({ id }) => id === chosen);
    if (!isOffered) form.setValue('userId', '');
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          control={form.control}
          name="period"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('payslips.month')}</FormLabel>
              <FormControl>
                <Input
                  type="month"
                  placeholder="2026-12"
                  max={today.slice(0, 7)}
                  {...field}
                  onChange={(event) => changePeriod(event.target.value)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="userId"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('employee')}</FormLabel>
              <FormControl>
                <EmployeeSelect employees={employees} former={former} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <p className="text-sm text-muted-foreground">{t('payslips.fromContract')}</p>
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={pending}>
            {t('payslips.generate')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
