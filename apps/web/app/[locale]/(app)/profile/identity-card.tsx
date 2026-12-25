'use client';

import { changedFields, chosenLanguage, onceSaved, onlyChanged } from '@ecole-saas/shared';
import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { ltr } from '@/components/admin/left-to-right';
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
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const NAME_MAX_LENGTH = 100;

const name = z.string().trim().min(1).max(NAME_MAX_LENGTH);

const identitySchema = z.object({ firstName: name, lastName: name, locale: z.enum(locales) });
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
  const t = useTranslations('profile.identity');
  const tCommon = useTranslations('common');
  const tFields = useTranslations('fields');
  const save = useSaveProfile();
  const pageLanguage = useLocale() as Locale;
  const form = useForm<IdentityValues>({
    resolver: useSchemaResolver(identitySchema),
    defaultValues: valuesOf(user, pageLanguage),
  });
  const { errors, isDirty, dirtyFields } = form.formState;
  useUnsavedChanges(isDirty, save.isPending);

  // The language always goes along: saving it is what tells a choice from the usual French. The
  // name does not, unless it was changed: the school may have corrected it meanwhile.
  const submit = form.handleSubmit((values) => {
    const sent = form.getValues();
    save.mutate(onlyChanged(values, [...Object.keys(dirtyFields), 'locale']), {
      onSuccess: (saved) => show(valuesOf(saved.user, pageLanguage), sent),
    });
  });

  function show(saved: IdentityValues, sent: IdentityValues) {
    const shown = onceSaved(saved, sent, form.getValues());
    form.reset(saved);
    for (const field of changedFields(saved, shown)) {
      form.setValue(field, shown[field], { shouldDirty: true });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('title')}</CardTitle>
        <CardDescription>{t('intro')}</CardDescription>
      </CardHeader>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <CardContent className="space-y-4">
          <NotSaved what={t('notSaved')} error={save.error} />
          <FormField
            label={tFields('email')}
            hint={
              ACCOUNTS_OF_THE_SCHOOL.includes(user.role)
                ? t('askDirection')
                : t.rich('askSupport', { email: SUPPORT_EMAIL, ltr })
            }
          >
            <Input value={user.email} readOnly dir="ltr" className="bg-muted/40" />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label={tFields('firstName')} error={errors.firstName?.message}>
              <Input required autoComplete="given-name" {...form.register('firstName')} />
            </FormField>
            <FormField label={tFields('lastName')} error={errors.lastName?.message}>
              <Input required autoComplete="family-name" {...form.register('lastName')} />
            </FormField>
          </div>
          <FormField label={t('language')} hint={t('languageHint')} error={errors.locale?.message}>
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
            {tCommon('save')}
          </Button>
          <p role="status" className="text-sm text-ink-500">
            {save.isSuccess && !isDirty && t('saved')}
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
