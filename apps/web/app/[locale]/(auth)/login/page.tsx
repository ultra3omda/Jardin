'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowRight, Eye, EyeOff, Info, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter, Link } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';

import { DemoAccountsBlock } from '@/components/auth/demo-accounts-block';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ApiError, login } from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { isLoginNotice, safeNextPath } from '@/lib/auth/login-redirect';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { chosenLanguage } from '@/lib/i18n/languages';
import { loginSchema, type LoginFormValues } from '@/lib/validation/auth.schemas';

import { NewPasswordHint } from '../_components/new-password-hint';

/** The schools to choose from, when the same address and password open several accounts. */
function schoolsOf(error: ApiError): string[] {
  if (error.code !== 'TENANT_SLUG_REQUIRED') return [];
  return (error.body as { availableTenantSlugs?: string[] }).availableTenantSlugs ?? [];
}

function LoginPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const errorMessage = useErrorMessage();
  const tNotice = useTranslations('errors.notice');
  const [error, setError] = useState<unknown>(null);
  // Kept once known: a wrong password must not take the school field away.
  const [schools, setSchools] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', tenantSlug: '' },
  });

  async function onSubmit(values: LoginFormValues) {
    setError(null);
    try {
      const session = await login(values);
      setSession(session);
      const page = safeNextPath(params.get('next')) as never;
      const locale = chosenLanguage(session.user);
      if (locale) router.push(page, { locale });
      else router.push(page);
    } catch (err) {
      setError(err);
      const found = err instanceof ApiError ? schoolsOf(err) : [];
      if (found.length > 0) setSchools(found);
    }
  }

  const notice = params.get('message');
  const code = error instanceof ApiError ? error.code : undefined;

  return (
    <div className="space-y-6">
      <header className="text-center">
        <h1 className="font-serif text-2xl font-semibold text-ink-900">Bienvenue</h1>
        <p className="mt-1 text-sm text-ink-500">Connectez-vous à votre espace</p>
      </header>

      {!error && isLoginNotice(notice) && (
        <Alert role="status">
          <Info className="h-4 w-4" aria-hidden="true" />
          <AlertDescription>{tNotice(notice)}</AlertDescription>
        </Alert>
      )}

      {Boolean(error) && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Connexion impossible</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>{errorMessage(error)}</p>
            {code === 'EMAIL_NOT_VERIFIED' && <NewPasswordHint />}
            {code === 'TENANT_SLUG_REQUIRED' && (
              <ul className="list-disc pl-5 text-sm">
                {schools.map((slug) => (
                  <li key={slug}>
                    <code>{slug}</code>
                  </li>
                ))}
              </ul>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    placeholder="vous@etablissement.tn"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel>Mot de passe</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      className="pe-10"
                      {...field}
                    />
                  </FormControl>
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute end-0 top-0 flex h-10 w-10 items-center justify-center text-ink-500 hover:text-ink-900"
                    aria-label={showPassword ? 'Masquer la saisie' : 'Afficher la saisie'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          {schools.length > 0 && (
            <FormField
              control={form.control}
              name="tenantSlug"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel>Slug de l&apos;établissement</FormLabel>
                  <FormControl>
                    <Input placeholder="ex: demo-ecole" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <div className="flex items-center justify-end text-sm">
            <Link href="/forgot-password" className="text-ink-500 hover:text-ambre-600">
              Mot de passe oublié ?
            </Link>
          </div>

          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="w-full bg-ambre-500 hover:bg-ambre-600 text-white py-6 rounded-lg font-semibold"
          >
            {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Se connecter
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>

          <p className="text-center text-sm text-ink-500">
            Pas encore de compte ?{' '}
            <Link href="/#demo-form" className="font-semibold text-ambre-600 hover:text-ambre-700">
              Demander une démo
            </Link>
          </p>
        </form>
      </Form>

      <DemoAccountsBlock />
    </div>
  );
}

function LoginFallback() {
  return (
    <div className="flex min-h-[200px] items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-ambre-500" aria-label="Chargement" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginPageContent />
    </Suspense>
  );
}
