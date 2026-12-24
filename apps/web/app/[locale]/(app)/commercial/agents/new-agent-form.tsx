'use client';

import { whose } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createAgent } from '@/lib/api/commercial';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import { NEW_PASSWORD_MIN } from '@/lib/validation/auth.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const name = z.string().trim().min(1).max(100);

const schema = z.object({
  firstName: name,
  lastName: name,
  email: z.string().trim().min(1).email().max(254),
  password: z.string().min(1).min(NEW_PASSWORD_MIN).max(128),
});

type NewAgent = z.infer<typeof schema>;

const EMPTY: NewAgent = { firstName: '', lastName: '', email: '', password: '' };

export function NewAgentForm() {
  const t = useTranslations('sales.agents');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const tAccounts = useTranslations('accounts');
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState } = useForm<NewAgent>({
    resolver: useSchemaResolver(schema),
    defaultValues: EMPTY,
  });
  const creation = useMutation({
    mutationFn: (values: NewAgent) => createAgent(requireToken(accessToken), values),
    onSuccess: ({ firstName, lastName }) => {
      reset(EMPTY);
      toast.success(t('created', whose(`${firstName} ${lastName}`)));
    },
    // Even refused: the address may belong to an agent whose account was closed.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['commercial', 'agents'] }),
  });

  const { errors } = formState;
  return (
    <form
      noValidate
      className="grid grid-cols-1 gap-4 rounded-lg border bg-card p-6 sm:grid-cols-2"
      onSubmit={handleSubmit((values) => creation.mutate(values))}
    >
      <FormField label={tFields('firstName')} error={errors.firstName?.message}>
        <Input {...register('firstName')} autoComplete="off" required />
      </FormField>
      <FormField label={tFields('lastName')} error={errors.lastName?.message}>
        <Input {...register('lastName')} autoComplete="off" required />
      </FormField>
      <FormField label={tFields('email')} error={errors.email?.message}>
        <Input {...register('email')} type="email" dir="ltr" autoComplete="off" required />
      </FormField>
      <FormField
        label={tAccounts('password')}
        hint={t('passwordHint', { min: NEW_PASSWORD_MIN })}
        error={errors.password?.message}
      >
        <Input {...register('password')} type="password" autoComplete="new-password" required />
      </FormField>
      {creation.error && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {errorMessage(creation.error)}
        </p>
      )}
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" disabled={creation.isPending}>
          {creation.isPending ? tCommon('pleaseWait') : t('create')}
        </Button>
      </div>
    </form>
  );
}
