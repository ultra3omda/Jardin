'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { EmployeeSelect, type EmployeeOption } from '@/components/hr/employee-select';
import { CONTRACT_TYPE_LABELS } from '@/components/hr/labels';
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

import { SELECT_CLASS } from './field-class';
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
  const form = useForm<ContractValues>({
    resolver: zodResolver(contractSchema),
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
              <FormLabel>Employé</FormLabel>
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
                <FormLabel>Type de contrat</FormLabel>
                <FormControl>
                  <select className={SELECT_CLASS} {...field}>
                    {Object.entries(CONTRACT_TYPE_LABELS).map(([type, label]) => (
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
          <NumberField
            control={form.control}
            name="baseSalary"
            label="Salaire de base (TND)"
            required
            placeholder="2200"
          />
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
              <FormItem>
                <FormLabel>Fin (optionnel)</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                {isOver && (
                  <FormDescription>
                    Ce contrat est terminé. Il reprend si vous mettez une fin à venir, ou si vous
                    l’effacez.
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <NumberField
          control={form.control}
          name="weeklyHours"
          label="Heures / semaine (optionnel)"
          placeholder="35"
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
