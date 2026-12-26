'use client';

import { chosenLanguage } from '@ecole-saas/shared';
import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';

import { DemoAccountsBlock } from '@/components/auth/demo-accounts-block';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Form } from '@/components/ui/form';
import { Illustration } from '@/components/ui/illustration';
import { Link, useRouter } from '@/i18n/routing';
import { ApiError, login } from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { isLoginNotice, safeNextPath } from '@/lib/auth/login-redirect';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePageTitle } from '@/lib/ui/use-page-title';
import { loginSchema, type LoginFormValues } from '@/lib/validation/auth.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { NewPasswordHint } from './new-password-hint';
import { PasswordField } from './password-field';
import { Refusal } from './refusal';
import { useAuthPath, useSchoolOfAddress } from './school-of-address';
import { SelectField } from './select-field';
import { SubmitButton } from './submit-button';
import { TextField } from './text-field';
import { useEarlyTyping } from './use-early-typing';

interface School {
  slug: string;
  name: string;
}

/** The schools to choose from, when the same address and password open several accounts. */
function schoolsOf(error: unknown): School[] {
  if (!(error instanceof ApiError) || error.code !== 'TENANT_SLUG_REQUIRED') return [];
  return (error.body as { availableTenants?: School[] }).availableTenants ?? [];
}

/** The page to open once signed in, as the address asks. */
const askedPage = () => safeNextPath(new URLSearchParams(window.location.search).get('next'));

function useLogin() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [error, setError] = useState<unknown>(null);
  // Kept once known: a wrong password must not take the choice away.
  const [schools, setSchools] = useState<School[]>([]);

  async function signIn(values: LoginFormValues) {
    setError(null);
    try {
      const session = await login(values);
      setSession(session);
      const page = askedPage() as never;
      const locale = chosenLanguage(session.user);
      if (locale) router.push(page, { locale });
      else router.push(page);
    } catch (err) {
      setError(err);
      const found = schoolsOf(err);
      if (found.length > 0) setSchools(found);
    }
  }

  return { signIn, error, schools, forgetSchools: () => setSchools([]) };
}

/** Width of the picture of the gate on a phone, in pixels. */
const GATE_WIDTH = 132;

/** Under the address of a school, its logo and its name; elsewhere, a welcome. */
function LoginTitle() {
  const t = useTranslations('auth');
  const tCommon = useTranslations('common');
  const school = useSchoolOfAddress();
  usePageTitle(`${school?.name ?? t('signIn')} — ${tCommon('appName')}`);

  return (
    <header className="text-center">
      {/* A phone does not show the panel beside the form: the gate stands above the welcome. */}
      {!school && (
        <Illustration
          name="entree-portail"
          width={GATE_WIDTH}
          className="mx-auto mb-3 md:hidden"
        />
      )}
      {school?.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known
        <img
          src={school.logoUrl}
          alt=""
          className="mx-auto mb-4 h-16 w-auto max-w-[12rem] object-contain"
        />
      )}
      <h1 className="break-words font-serif text-2xl font-semibold text-ink-900">
        {school?.name ?? t('welcome')}
      </h1>
      <p className="mt-1 text-sm text-ink-500">{t('welcomeText')}</p>
    </header>
  );
}

/**
 * Why the person was sent here, as the address says it. Only the browser knows the address: the
 * page the server sends has everything else.
 */
function LoginNotice() {
  const t = useTranslations('errors.notice');
  const notice = useSearchParams().get('message');
  if (!isLoginNotice(notice)) return null;

  return (
    <Alert role="status">
      <Info className="h-4 w-4" aria-hidden="true" />
      <AlertDescription>{t(notice)}</AlertDescription>
    </Alert>
  );
}

function LoginRefusal({ error }: { error: unknown }) {
  const errorMessage = useErrorMessage();
  const isUnconfirmed = error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED';

  return (
    <Refusal>
      <p>{errorMessage(error)}</p>
      {isUnconfirmed && <NewPasswordHint />}
    </Refusal>
  );
}

/** For whoever cannot sign in here: another school, or none yet. */
function OtherWays() {
  const t = useTranslations('auth');
  const school = useSchoolOfAddress();
  const linkClass = 'font-medium text-primary hover:underline';

  return (
    <p className="text-center text-sm text-ink-500">
      {school ? (
        <Link href="/login" className={linkClass}>
          {t('elsewhere')}
        </Link>
      ) : (
        t.rich('noAccount', {
          link: (chunks) => (
            <Link href="/#demo-form" className={linkClass}>
              {chunks}
            </Link>
          ),
        })
      )}
    </p>
  );
}

export function LoginForm() {
  const t = useTranslations('auth');
  const tFields = useTranslations('fields');
  const authPath = useAuthPath();
  const school = useSchoolOfAddress();
  const { signIn, error, schools, forgetSchools } = useLogin();
  const form = useForm<LoginFormValues>({
    resolver: useSchemaResolver(loginSchema),
    defaultValues: { email: '', password: '', tenantSlug: school?.slug ?? '' },
  });
  const { control, formState, handleSubmit } = form;
  const formRef = useEarlyTyping(form);

  /** The schools to choose from are those of the address they were found with. */
  function changeAddress() {
    if (schools.length === 0) return;
    forgetSchools();
    form.setValue('tenantSlug', school?.slug ?? '');
  }

  return (
    <div className="space-y-6">
      <LoginTitle />
      {error ? (
        <LoginRefusal error={error} />
      ) : (
        <Suspense fallback={null}>
          <LoginNotice />
        </Suspense>
      )}

      <Form {...form}>
        <form ref={formRef} onSubmit={handleSubmit(signIn)} noValidate className="space-y-4">
          <TextField
            control={control}
            name="email"
            label={tFields('email')}
            type="email"
            autoComplete="email"
            dir="ltr"
            onType={changeAddress}
          />
          <PasswordField
            control={control}
            name="password"
            label={t('password')}
            autoComplete="current-password"
          />
          {schools.length > 0 && (
            <SelectField
              control={control}
              name="tenantSlug"
              label={t('school')}
              options={schools.map(({ slug, name }) => ({ value: slug, label: name }))}
            />
          )}
          <p className="text-end text-sm">
            <Link
              href={authPath('forgot-password')}
              className="text-ink-500 hover:text-ink-900 hover:underline"
            >
              {t('forgotten')}
            </Link>
          </p>
          <SubmitButton
            isSending={formState.isSubmitting}
            size="lg"
            variant={school ? 'default' : 'accent'}
          >
            {t('signIn')}
          </SubmitButton>
          <OtherWays />
        </form>
      </Form>

      {!school && <DemoAccountsBlock />}
    </div>
  );
}
