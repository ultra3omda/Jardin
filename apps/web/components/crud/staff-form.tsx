'use client';

import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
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
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
  /** With an `email`, the address can be corrected too. */
  defaultValues: EditStaffValues;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  onSubmit: (values: EditStaffValues) => void;
  onCancel: () => void;
}

export function StaffEditForm({
  defaultValues,
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: StaffEditFormProps) {
  const form = useForm<EditStaffValues>({
    resolver: zodResolver(editStaffSchema),
    defaultValues,
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
        {defaultValues.email !== undefined && (
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>E-mail</FormLabel>
                <FormControl>
                  <Input type="email" {...field} />
                </FormControl>
                <FormDescription>
                  Si vous changez l’adresse, cette personne est déconnectée, et la nouvelle reçoit un
                  e-mail. Le mot de passe qu’elle avait choisi ne marche plus : elle en choisit un autre.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        {notSaved}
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
