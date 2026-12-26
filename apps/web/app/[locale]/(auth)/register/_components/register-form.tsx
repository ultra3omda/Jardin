'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { Form } from '@/components/ui/form';
import { Link, useRouter } from '@/i18n/routing';
import { ApiError, register } from '@/lib/api/client';
import type { InviteLookup } from '@/lib/api/invites';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { registerSchema, type RegisterFormValues } from '@/lib/validation/auth.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { AuthCard } from '../../_components/auth-card';
import { Refusal } from '../../_components/refusal';
import { useAuthPath } from '../../_components/school-of-address';
import { SubmitButton } from '../../_components/submit-button';
import { AccountFields } from './account-fields';
import { SchoolFields } from './school-fields';

/** Refusals about the code of the school, shown under its field. */
const CODE_REFUSALS = new Set(['TENANT_SLUG_TAKEN', 'SLUG_RESERVED']);

interface RegisterFormProps {
  inviteToken: string;
  invitation: InviteLookup;
}

function useRegistration({ inviteToken, invitation }: RegisterFormProps) {
  const router = useRouter();
  const locale = useLocale();
  const setSession = useAuthStore((s) => s.setSession);
  const errorMessage = useErrorMessage();
  const [refusal, setRefusal] = useState<string | null>(null);
  const form = useForm<RegisterFormValues>({
    resolver: useSchemaResolver(registerSchema),
    defaultValues: {
      inviteToken,
      // The kind of school stays to be chosen: it decides on what Klasso will show.
      tenant: invitation.bound ? undefined : { name: '', slug: '' },
      admin: { email: invitation.invitedEmail ?? '', firstName: '', lastName: '', password: '' },
    },
  });

  async function send(values: RegisterFormValues) {
    setRefusal(null);
    try {
      setSession(await register(values, locale));
      router.push('/dashboard');
    } catch (err) {
      if (err instanceof ApiError && CODE_REFUSALS.has(err.code ?? '')) {
        form.setError('tenant.slug', { type: 'manual', message: errorMessage(err) });
        return;
      }
      setRefusal(errorMessage(err));
    }
  }

  return { form, refusal, send };
}

/**
 * The answer to an invitation. One that leads into a school asks for the person
 * only: whatever they typed about a school would be ignored, or worse, refused
 * because their school already has that name.
 */
export function RegisterForm({ inviteToken, invitation }: RegisterFormProps) {
  const t = useTranslations('auth');
  const { form, refusal, send } = useRegistration({ inviteToken, invitation });
  const { bound: isJoining, organizationName, invitedEmail } = invitation;
  const account = <AccountFields control={form.control} isEmailLocked={invitedEmail !== null} />;

  return (
    <AuthCard
      title={isJoining ? t('join.title', { name: organizationName ?? '' }) : t('create.title')}
      isResult
      description={t(isJoining ? 'join.text' : 'create.text')}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-6">
          {refusal && <Refusal>{refusal}</Refusal>}
          {isJoining ? (
            <div className="space-y-4">{account}</div>
          ) : (
            <>
              <FieldGroup legend={t('create.school')}>
                <SchoolFields />
              </FieldGroup>
              <FieldGroup legend={t('create.account')}>{account}</FieldGroup>
            </>
          )}
          <SubmitButton isSending={form.formState.isSubmitting}>
            {t(isJoining ? 'join.submit' : 'create.submit')}
          </SubmitButton>
        </form>
      </Form>
      <SignInInstead />
    </AuthCard>
  );
}

function FieldGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="text-lg font-semibold leading-[1.625rem] text-foreground">{legend}</legend>
      {children}
    </fieldset>
  );
}

function SignInInstead() {
  const t = useTranslations('auth');
  const authPath = useAuthPath();

  return (
    <p className="text-center text-sm text-muted-foreground">
      {t.rich('haveAccount', {
        link: (chunks) => (
          <Link href={authPath('login')} className="font-medium text-primary hover:underline">
            {chunks}
          </Link>
        ),
      })}
    </p>
  );
}
