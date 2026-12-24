'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Loader2 } from 'lucide-react';
import type { Route } from 'next';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Form } from '@/components/ui/form';
import { Link, useRouter } from '@/i18n/routing';
import { ApiError, register } from '@/lib/api/client';
import type { InviteLookup } from '@/lib/api/invites';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { registerSchema, type RegisterFormValues } from '@/lib/validation/auth.schemas';

import { ResultTitle } from '../../_components/result-title';
import { AccountFields } from './account-fields';
import { SchoolFields } from './school-fields';

/** Refusals about the address of the school, shown under its field. */
const SLUG_REFUSALS = new Set(['TENANT_SLUG_TAKEN', 'SLUG_RESERVED']);

const NEW_SCHOOL: RegisterFormValues['tenant'] = { name: '', slug: '', type: 'KINDERGARTEN' };

interface RegisterFormProps {
  inviteToken: string;
  invitation: InviteLookup;
}

/**
 * The answer to an invitation. One that leads into a school asks for the person
 * only: whatever they typed about a school would be ignored, or worse, refused
 * because their school already has that name.
 */
export function RegisterForm({ inviteToken, invitation }: RegisterFormProps) {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const errorMessage = useErrorMessage();
  const [serverError, setServerError] = useState<string | null>(null);
  const { bound: isJoining, organizationName, invitedEmail } = invitation;

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      inviteToken,
      tenant: isJoining ? undefined : NEW_SCHOOL,
      admin: { email: invitedEmail ?? '', firstName: '', lastName: '', password: '' },
    },
  });

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    try {
      setSession(await register(values));
      router.push('/dashboard' as Route);
    } catch (err) {
      if (err instanceof ApiError && SLUG_REFUSALS.has(err.code ?? '')) {
        form.setError('tenant.slug', { type: 'manual', message: errorMessage(err) });
        return;
      }
      setServerError(errorMessage(err));
    }
  }

  const account = <AccountFields control={form.control} isEmailLocked={invitedEmail !== null} />;

  return (
    <Card>
      <CardHeader>
        <ResultTitle>
          <span className="min-w-0 break-words leading-tight">
            {isJoining ? `Rejoindre ${organizationName}` : 'Créer un établissement'}
          </span>
        </ResultTitle>
        <CardDescription>
          {isJoining
            ? "Votre établissement est déjà prêt sur Klasso. Il ne reste qu'à créer votre compte de direction."
            : 'Créez le compte de votre école et son premier administrateur.'}
        </CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <CardContent className="space-y-6">
            {serverError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Erreur</AlertTitle>
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            )}
            {isJoining ? (
              <div className="space-y-4">{account}</div>
            ) : (
              <>
                <FieldGroup legend="Établissement">
                  <SchoolFields control={form.control} />
                </FieldGroup>
                <FieldGroup legend="Administrateur initial">{account}</FieldGroup>
              </>
            )}
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {isJoining ? "Rejoindre l'établissement" : "Créer l'établissement"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Déjà un compte ?{' '}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Se connecter
              </Link>
            </p>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}

function FieldGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}
