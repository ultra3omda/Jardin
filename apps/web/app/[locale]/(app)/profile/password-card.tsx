'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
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

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Mot de passe actuel requis'),
    newPassword: z.string().min(12, 'Au moins 12 caractères').max(128),
    confirmPassword: z.string(),
  })
  .refine((typed) => typed.newPassword === typed.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmPassword'],
  });
type PasswordValues = z.infer<typeof passwordSchema>;

/** A new password, which closes every session. */
export function PasswordCard({ accessToken }: { accessToken: string }) {
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const { errors } = form.formState;
  const change = useMutation({
    mutationFn: ({ currentPassword, newPassword }: PasswordValues) =>
      changeMyPassword(accessToken, { currentPassword, newPassword }),
    // The server has closed every session, this one included.
    onSuccess: () => endSession('password-changed'),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Mot de passe</CardTitle>
        <CardDescription>
          Choisir un nouveau mot de passe déconnectera toutes vos sessions actives, y compris
          celle-ci.
        </CardDescription>
      </CardHeader>
      <form
        onSubmit={(event) => void form.handleSubmit((values) => change.mutate(values))(event)}
        noValidate
      >
        <CardContent className="space-y-4">
          <NotSaved what="Votre mot de passe n’a pas changé." error={change.error} />
          <FormField label="Mot de passe actuel" error={errors.currentPassword?.message}>
            <Input
              type="password"
              autoComplete="current-password"
              {...form.register('currentPassword')}
            />
          </FormField>
          <FormField
            label="Nouveau mot de passe"
            hint="Au moins 12 caractères."
            error={errors.newPassword?.message}
          >
            <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
          </FormField>
          <FormField label="Confirmer" error={errors.confirmPassword?.message}>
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
            Changer le mot de passe
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
