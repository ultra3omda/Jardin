'use client';

import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { FormField } from '@/components/crud/form-page';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { changeMyPassword } from '@/lib/api/client';
import { endSession } from '@/lib/auth/session';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { NEW_PASSWORD_MIN, resetPasswordSchema } from '@/lib/validation/auth.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const passwordSchema = z.object({ currentPassword: z.string().min(1) }).and(resetPasswordSchema);
type PasswordValues = z.infer<typeof passwordSchema>;

/** A new password, which closes every session. */
export function PasswordCard({ accessToken }: { accessToken: string }) {
  const t = useTranslations('profile.password');
  const form = useForm<PasswordValues>({
    resolver: useSchemaResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const { errors, isDirty } = form.formState;
  const change = useMutation({
    mutationFn: ({ currentPassword, newPassword }: PasswordValues) =>
      changeMyPassword(accessToken, { currentPassword, newPassword }),
    // The server has closed every session, this one included.
    onSuccess: () => endSession('password-changed'),
  });
  useUnsavedChanges(isDirty, change.isPending);

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('title')}</CardTitle>
        <CardDescription>{t('intro')}</CardDescription>
      </CardHeader>
      <form
        onSubmit={(event) => void form.handleSubmit((values) => change.mutate(values))(event)}
        noValidate
      >
        <CardContent className="space-y-4">
          <NotSaved what={t('notChanged')} error={change.error} />
          <FormField label={t('current')} error={errors.currentPassword?.message}>
            <Input
              type="password"
              autoComplete="current-password"
              {...form.register('currentPassword')}
            />
          </FormField>
          <FormField
            label={t('new')}
            hint={t('hint', { min: NEW_PASSWORD_MIN })}
            error={errors.newPassword?.message}
          >
            <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
          </FormField>
          <FormField label={t('again')} error={errors.confirmPassword?.message}>
            <Input
              type="password"
              autoComplete="new-password"
              {...form.register('confirmPassword')}
            />
          </FormField>
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={change.isPending}>
            {change.isPending && (
              <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {t('change')}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
