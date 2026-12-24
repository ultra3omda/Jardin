'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import { createStaffSchema } from '@/lib/validation/staff.schemas';

const PASSWORD_MIN = 12;

const schema = createStaffSchema.extend({
  password: z.string().min(PASSWORD_MIN, `${PASSWORD_MIN} caractères au moins`).max(128),
});

type NewAgent = z.infer<typeof schema>;

const EMPTY: NewAgent = { firstName: '', lastName: '', email: '', password: '' };

export function NewAgentForm() {
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState } = useForm<NewAgent>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  });
  const creation = useMutation({
    mutationFn: (values: NewAgent) => createAgent(requireToken(accessToken), values),
    onSuccess: ({ firstName, lastName }) => {
      reset(EMPTY);
      toast.success(`Compte de ${firstName} ${lastName} créé.`);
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
      <FormField label="Prénom" error={errors.firstName?.message}>
        <Input {...register('firstName')} autoComplete="off" required />
      </FormField>
      <FormField label="Nom" error={errors.lastName?.message}>
        <Input {...register('lastName')} autoComplete="off" required />
      </FormField>
      <FormField label="Adresse e-mail" error={errors.email?.message}>
        <Input {...register('email')} type="email" dir="ltr" autoComplete="off" required />
      </FormField>
      <FormField
        label="Mot de passe temporaire"
        hint={`${PASSWORD_MIN} caractères au moins. Aucun e-mail ne part : communiquez-le vous-même.`}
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
          {creation.isPending ? 'Création en cours…' : 'Créer le commercial'}
        </Button>
      </div>
    </form>
  );
}
