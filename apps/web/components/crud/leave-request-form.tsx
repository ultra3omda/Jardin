'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { EmployeeSelect, type EmployeeOption } from '@/components/hr/employee-select';
import { LEAVE_TYPES, namesOf } from '@/components/hr/labels';
import { Button } from '@/components/ui/button';
import { TEXTAREA_CLASS } from '@/components/ui/field-styles';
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
import { Select } from '@/components/ui/select';
import { useSchoolClock } from '@/lib/api/school-clock';
import { leaveSchema, ONESELF, type LeaveValues } from '@/lib/validation/hr.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export interface LeaveRequestFormProps {
  /** Whom it can be for, besides oneself. Left out, it is for oneself. */
  employees?: EmployeeOption[];
  /** The list could not be read: a leave written now could only be for the wrong person. */
  employeesMissing?: boolean;
  /** What to say of the days somebody has left, once it is known who it is. */
  balanceOf?: (leave: Pick<LeaveValues, 'userId' | 'startDate'>) => ReactNode;
  submitLabel: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  onSubmit: (values: LeaveValues) => void;
  onCancel: () => void;
}

export function LeaveRequestForm({
  employees,
  employeesMissing,
  balanceOf,
  submitLabel,
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: LeaveRequestFormProps) {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const form = useForm<LeaveValues>({
    resolver: useSchemaResolver(
      leaveSchema(useTranslations('hr.problems'), {
        asksWhom: Boolean(employees),
        today: useSchoolClock().today(),
      }),
    ),
    defaultValues: { userId: '', type: 'PAID', startDate: '', endDate: '', reason: '' },
  });
  const [userId, startDate] = form.watch(['userId', 'startDate']);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {employees && (
          <FormField
            control={form.control}
            name="userId"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>{t('leave.for')}</FormLabel>
                <FormControl>
                  <EmployeeSelect
                    employees={[{ id: ONESELF, label: t('leave.myself') }, ...employees]}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        {(!employees || userId) && balanceOf?.({ userId, startDate })}
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('leave.type')}</FormLabel>
              <FormControl>
                <Select {...field}>
                  {Object.entries(namesOf(LEAVE_TYPES, t)).map(([type, label]) => (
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              <FormItem required>
                <FormLabel>{tFields('end')}</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="reason"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {tFields('reason')} {tCommon('optional')}
              </FormLabel>
              <FormControl>
                <textarea rows={2} className={TEXTAREA_CLASS} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={pending} disabled={employeesMissing}>
            {submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
