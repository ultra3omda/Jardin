'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';

import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Link, useRouter } from '@/i18n/routing';
import { ApiError, resetPassword } from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import {
  NEW_PASSWORD_MIN,
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/lib/validation/auth.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { AuthCard } from '../_components/auth-card';
import { PasswordField } from '../_components/password-field';
import { Refusal } from '../_components/refusal';
import { useAuthPath } from '../_components/school-of-address';
import { SubmitButton } from '../_components/submit-button';
import { WaitingCard } from '../_components/waiting-card';

/** Shorter than that, the link was cut by the mail program. */
const TOKEN_MIN_LENGTH = 20;

function CutLink() {
  const t = useTranslations('auth');
  const authPath = useAuthPath();

  return (
    <AuthCard
      title={t('reset.cut')}
      illustration="lien-expire"
      description={t('reset.cutText')}
    >
      <Button asChild className="w-full">
        <Link href={authPath('forgot-password')}>{t('reset.newLink')}</Link>
      </Button>
      <BackLink href={authPath('login')} label={t('back')} />
    </AuthCard>
  );
}

/** Why the password was not saved. A link that is over cannot be tried again: here is another. */
function ResetRefusal({ error }: { error: unknown }) {
  const t = useTranslations('auth');
  const authPath = useAuthPath();
  const errorMessage = useErrorMessage();
  const isLinkRefused =
    error instanceof ApiError && error.code?.startsWith('PASSWORD_RESET_TOKEN_');

  return (
    <Refusal>
      <p>{errorMessage(error)}</p>
      {isLinkRefused && (
        <Link href={authPath('forgot-password')} className="font-medium underline">
          {t('reset.newLink')}
        </Link>
      )}
    </Refusal>
  );
}

function NewPasswordForm({ token }: { token: string }) {
  const t = useTranslations('auth');
  const router = useRouter();
  const authPath = useAuthPath();
  const [error, setError] = useState<unknown>(null);
  const form = useForm<ResetPasswordFormValues>({
    resolver: useSchemaResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  async function save({ newPassword }: ResetPasswordFormValues) {
    setError(null);
    try {
      await resetPassword({ token, newPassword });
      router.push(`${authPath('login')}?message=password-changed` as never);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <AuthCard title={t('reset.title')} description={t('reset.text')}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(save)} noValidate className="space-y-5">
          {Boolean(error) && <ResetRefusal error={error} />}
          <PasswordField
            control={form.control}
            name="newPassword"
            label={t('reset.title')}
            hint={t('passwordHint', { min: NEW_PASSWORD_MIN })}
            autoComplete="new-password"
          />
          <PasswordField
            control={form.control}
            name="confirmPassword"
            label={t('reset.confirm')}
            autoComplete="new-password"
          />
          <SubmitButton isSending={form.formState.isSubmitting}>{t('reset.save')}</SubmitButton>
        </form>
      </Form>
      <BackLink href={authPath('login')} label={t('back')} />
    </AuthCard>
  );
}

function ResetPassword() {
  const token = useSearchParams().get('token') ?? '';
  return token.length < TOKEN_MIN_LENGTH ? <CutLink /> : <NewPasswordForm token={token} />;
}

export default function ResetPasswordPage() {
  const t = useTranslations('common');

  return (
    <Suspense fallback={<WaitingCard>{t('loading')}</WaitingCard>}>
      <ResetPassword />
    </Suspense>
  );
}
