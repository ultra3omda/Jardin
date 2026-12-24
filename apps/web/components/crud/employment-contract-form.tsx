'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { EmployeeSelect, type EmployeeOption } from '@/components/hr/employee-select';
import { CONTRACT_TYPES, namesOf } from '@/components/hr/labels';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ModalActions } from '@/components/ui/modal';
import { contractSchema, type ContractValues } from '@/lib/validation/hr.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { SELECT_CLASS } from './field-class';
import { AmountField } from './form-fields';
import { NumberField } from './number-field';

export interface EmploymentContractFormProps {
  employees: EmployeeOption[];
  defaultValues?: Partial<ContractValues>;
  /** The employee of a contract does not change once it is written. */
  employeeLocked?: boolean;
  /** Says how to make a contract that is over run again. */
  isOver?: boolean;
  submitLabel: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  onSubmit: (values: ContractValues) => void;
  onCancel: () => void;
}

export function EmploymentContractForm({
  employees,
  defaultValues,
  employeeLocked,
  isOver,
  submitLabel,
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: EmploymentContractFormProps) {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const form = useForm<ContractValues>({
    resolver: useSchemaResolver(contractSchema(useTranslations('hr.problems'))),
    defaultValues: {
      userId: '',
      type: 'CDI',
      startDate: '',
      endDate: '',
      weeklyHours: null,
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          control={form.control}
          name="userId"
          render={({ field }) => (
            <FormItem required={!employeeLocked}>
              <FormLabel>{t('employee')}</FormLabel>
              <FormControl>
                <EmployeeSelect employees={employees} {...field} disabled={employeeLocked} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('contracts.type')}</FormLabel>
                <FormControl>
                  <select className={SELECT_CLASS} {...field}>
                    {Object.entries(namesOf(CONTRACT_TYPES, t)).map(([type, label]) => (
                      <option key={type} value={type}>
                        {label}
                      </option>
                    ))}
                  </select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <AmountField
            name="baseSalary"
            label={t('inDinars', { label: t('contracts.baseSalary') })}
            required
            placeholder="2200"
          />
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>{tFields('start')}</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {tFields('end')} {tCommon('optional')}
                </FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                {isOver && <FormDescription>{t('contracts.over')}</FormDescription>}
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <NumberField
          control={form.control}
          name="weeklyHours"
          label={`${t('contracts.weeklyHours')} ${tCommon('optional')}`}
          placeholder="35"
        />
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tCommon('pleaseWait') : submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
