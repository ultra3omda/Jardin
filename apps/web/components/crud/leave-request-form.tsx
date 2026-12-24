'use client';

import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { EmployeeSelect, type EmployeeOption } from '@/components/hr/employee-select';
import { LEAVE_TYPE_LABELS } from '@/components/hr/labels';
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
import { leaveSchema, type LeaveValues } from '@/lib/validation/hr.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { SELECT_CLASS, TEXTAREA_CLASS } from './field-class';

export interface LeaveRequestFormProps {
  /** Whom it can be for, besides oneself. Left out, it is for oneself. */
  employees?: EmployeeOption[];
  /** What to say of the days somebody has left; an empty `userId` is the person who is signed in. */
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
  balanceOf,
  submitLabel,
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: LeaveRequestFormProps) {
  const form = useForm<LeaveValues>({
    resolver: useSchemaResolver(leaveSchema),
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
              <FormItem>
                <FormLabel>Pour</FormLabel>
                <FormControl>
                  <EmployeeSelect employees={employees} oneself="Moi-même" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        {balanceOf?.({ userId, startDate })}
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type de congé</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field}>
                  {Object.entries(LEAVE_TYPE_LABELS).map(([type, label]) => (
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>Début</FormLabel>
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
                <FormLabel>Fin</FormLabel>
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
              <FormLabel>Motif (optionnel)</FormLabel>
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
            Annuler
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'Veuillez patienter…' : submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
