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
import { Select } from '@/components/ui/select';
import { contractSchema, MAX_TEXT, type ContractValues } from '@/lib/validation/hr.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { AmountField, LongTextField } from './form-fields';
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
  const neverHadEnd = defaultValues?.type === 'CDD' && !defaultValues.endDate;
  const form = useForm<ContractValues>({
    resolver: useSchemaResolver(contractSchema(useTranslations('hr.problems'), { neverHadEnd })),
    defaultValues: {
      userId: '',
      type: 'CDI',
      startDate: '',
      endDate: '',
      weeklyHours: null,
      notes: '',
      ...defaultValues,
    },
  });

  const needsEnd = form.watch('type') === 'CDD' && !neverHadEnd;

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
                  <Select {...field}>
                    {Object.entries(namesOf(CONTRACT_TYPES, t)).map(([type, label]) => (
                      <option key={type} value={type}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <AmountField
            name="baseSalary"
            label={t('inDinars', {
              label: t(employeeLocked ? 'contracts.startingSalary' : 'contracts.baseSalary'),
            })}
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
              <FormItem required={needsEnd}>
                <FormLabel>
                  {tFields('end')} {!needsEnd && tCommon('optional')}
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
        <LongTextField
          name="notes"
          label={`${t('contracts.notes')} ${tCommon('optional')}`}
          maxLength={MAX_TEXT}
        />
        {/* The employee of a contract is locked once it is written: this one is being corrected. */}
        {employeeLocked && (
          <p className="text-sm text-muted-foreground">{t('contracts.salaryChange')}</p>
        )}
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={pending}>
            {submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
