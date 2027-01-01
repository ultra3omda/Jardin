'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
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
import type { StaffEditInput, StaffUser } from '@/lib/api/staff';
import { shownAddress } from '@/lib/validation/account-address';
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

export function StaffCreateForm({
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: StaffCreateFormProps) {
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
          <Button type="submit" loading={pending}>
            {submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

export interface StaffEditFormProps {
  person: Pick<StaffUser, 'firstName' | 'lastName' | 'email' | 'phone'>;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  /** Is given what was touched, and nothing else. */
  onSubmit: (changes: StaffEditInput) => void;
  onCancel: () => void;
}

export function StaffEditForm({
  person,
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: StaffEditFormProps) {
  const t = useTranslations('accounts');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const [opened] = useState<EditStaffValues>(() => ({
    firstName: person.firstName,
    lastName: person.lastName,
    email: shownAddress(person.email),
    phone: person.phone ?? '',
  }));
  const hasEmail = opened.email !== '';
  const [schema] = useState(() => editStaffSchema({ hasEmail }));
  const form = useForm<EditStaffValues>({
    resolver: useSchemaResolver(schema),
    defaultValues: opened,
  });
  const submit = form.handleSubmit((typed) => {
    const changed = changedFields(opened, typed);
    if (changed.length === 0) return onCancel();
    onSubmit(onlyChanged({ ...typed, phone: typed.phone || null }, changed));
  });

  return (
    <Form {...form}>
      <form noValidate onSubmit={submit} className="space-y-4">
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
            <FormItem required={hasEmail}>
              <FormLabel>{tFields('email')}</FormLabel>
              <FormControl>
                <Input type="email" dir="ltr" {...field} />
              </FormControl>
              <FormDescription>{t(hasEmail ? 'emailHint' : 'noEmailHint')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {tFields('phone')} {tCommon('optional')}
              </FormLabel>
              <FormControl>
                <Input type="tel" dir="ltr" {...field} />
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
          <Button type="submit" loading={pending}>
            {tCommon('save')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
