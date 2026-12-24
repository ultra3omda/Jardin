'use client';

import { chosenLanguage } from '@ecole-saas/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { SELECT_CLASS } from '@/components/crud/field-class';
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
import { locales, type Locale } from '@/i18n';
import { useSaveProfile } from '@/lib/api/profile';
import type { AuthUser, UserRole } from '@/lib/auth/types';
import { SUPPORT_EMAIL } from '@/lib/config/contact';
import { LANGUAGES } from '@/lib/i18n/languages';

const NAME_MAX_LENGTH = 100;

const name = (missing: string) =>
  z.string().trim().min(1, missing).max(NAME_MAX_LENGTH, `${NAME_MAX_LENGTH} caractères au plus`);

const identitySchema = z.object({
  firstName: name('Prénom requis'),
  lastName: name('Nom requis'),
  locale: z.enum(locales),
});
type IdentityValues = z.infer<typeof identitySchema>;

/** Their address is corrected by the direction, in the list of the people of the school. */
const ACCOUNTS_OF_THE_SCHOOL: readonly UserRole[] = ['TEACHER', 'STAFF', 'PARENT'];

/** Until somebody chooses a language, theirs is the one they read the page in. */
const valuesOf = (user: AuthUser, pageLanguage: Locale): IdentityValues => ({
  firstName: user.firstName,
  lastName: user.lastName,
  locale: chosenLanguage(user) ?? pageLanguage,
});

/** The name and the language of somebody, which they change themselves. */
export function IdentityCard({ user }: { user: AuthUser }) {
  const save = useSaveProfile();
  const pageLanguage = useLocale() as Locale;
  const form = useForm<IdentityValues>({
    resolver: zodResolver(identitySchema),
    defaultValues: valuesOf(user, pageLanguage),
  });
  const { errors, isDirty } = form.formState;

  const submit = form.handleSubmit((values) =>
    save.mutate(values, { onSuccess: () => form.reset(values) }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Informations personnelles</CardTitle>
        <CardDescription>Votre nom et la langue de Klasso.</CardDescription>
      </CardHeader>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <CardContent className="space-y-4">
          <NotSaved what="Vos informations ne sont pas enregistrées." error={save.error} />
          <FormField label="Email" hint={addressHint(user.role)}>
            <Input value={user.email} readOnly className="bg-muted/40" />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Prénom" error={errors.firstName?.message}>
              <Input required autoComplete="given-name" {...form.register('firstName')} />
            </FormField>
            <FormField label="Nom" error={errors.lastName?.message}>
              <Input required autoComplete="family-name" {...form.register('lastName')} />
            </FormField>
          </div>
          <FormField
            label="Langue"
            hint="Pour les pages de Klasso et les e-mails que vous recevez."
            error={errors.locale?.message}
          >
            <select className={SELECT_CLASS} {...form.register('locale')}>
              {locales.map((language) => (
                <option key={language} value={language} lang={language}>
                  {LANGUAGES[language].name}
                </option>
              ))}
            </select>
          </FormField>
        </CardContent>
        <CardFooter className="gap-4">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            Enregistrer
          </Button>
          <p role="status" className="text-sm text-ink-500">
            {save.isSuccess && !isDirty && 'Vos informations sont enregistrées.'}
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}

const addressHint = (role: UserRole): string =>
  ACCOUNTS_OF_THE_SCHOOL.includes(role)
    ? 'Pour changer d’adresse, demandez-le à la direction de votre établissement.'
    : `Pour changer d’adresse, écrivez à ${SUPPORT_EMAIL}.`;
