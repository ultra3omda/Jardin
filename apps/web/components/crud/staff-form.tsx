'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import {
  createStaffSchema,
  editStaffSchema,
  type CreateStaffValues,
  type EditStaffValues,
} from '@/lib/validation/staff.schemas';

export interface StaffCreateFormProps {
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: CreateStaffValues) => void;
  onCancel: () => void;
}

export function StaffCreateForm({ submitLabel, pending, onSubmit, onCancel }: StaffCreateFormProps) {
  const form = useForm<CreateStaffValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: { firstName: '', lastName: '', email: '' },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="firstName"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Prénom</FormLabel>
              <FormControl>
                <Input placeholder="Amine" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="lastName"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Nom</FormLabel>
              <FormControl>
                <Input placeholder="Ben Salah" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>E-mail</FormLabel>
              <FormControl>
                <Input type="email" placeholder="amine@ecole.tn" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            Annuler
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'En cours…' : submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

export interface StaffEditFormProps {
  defaultValues: EditStaffValues;
  pending: boolean;
  onSubmit: (values: EditStaffValues) => void;
  onCancel: () => void;
}

export function StaffEditForm({ defaultValues, pending, onSubmit, onCancel }: StaffEditFormProps) {
  const form = useForm<EditStaffValues>({
    resolver: zodResolver(editStaffSchema),
    defaultValues,
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="firstName"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Prénom</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="lastName"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Nom</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            Annuler
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'En cours…' : 'Enregistrer'}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
