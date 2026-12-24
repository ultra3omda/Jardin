'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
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
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

export interface StaffCreateFormProps {
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: CreateStaffValues) => void;
  onCancel: () => void;
}

export function StaffCreateForm({ submitLabel, pending, onSubmit, onCancel }: StaffCreateFormProps) {
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const form = useForm<CreateStaffValues>({
    resolver: useSchemaResolver(createStaffSchema),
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
              <FormLabel>{tFields('firstName')}</FormLabel>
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
              <FormLabel>{tFields('lastName')}</FormLabel>
              <FormControl>
                <Input {...field} />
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
              <FormLabel>{tFields('email')}</FormLabel>
              <FormControl>
                <Input type="email" dir="ltr" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tCommon('saving') : submitLabel}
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
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const form = useForm<EditStaffValues>({
    resolver: useSchemaResolver(editStaffSchema),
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
              <FormLabel>{tFields('firstName')}</FormLabel>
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
              <FormLabel>{tFields('lastName')}</FormLabel>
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
                <FormLabel>{tFields('email')}</FormLabel>
                <FormControl>
                  <Input type="email" dir="ltr" {...field} />
                </FormControl>
                <FormDescription>{t('staff.emailHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {tCommon(pending ? 'saving' : 'save')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
