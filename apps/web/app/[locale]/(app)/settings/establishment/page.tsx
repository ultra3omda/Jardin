'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { languageTitle } from '@/components/admin/language-title';
import { ltr } from '@/components/admin/left-to-right';
import { SchoolAddresses } from '@/components/admin/school-addresses';
import { Button } from '@/components/ui/button';
import { mailToSupport } from '@/components/ui/mail-to-support';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { SUPPORT_EMAIL } from '@/lib/config/contact';
import { cn } from '@/lib/utils';

import { SETTINGS_COLUMN, SettingsSection } from '../_components/settings-section';

import { EmployerSection } from './employer-section';
import { SchoolContact } from './school-contact';

/** In English, whatever the language of the page. */
const asNamed = (timeZone: string) => (
  <bdi dir="ltr" lang="en">
    {timeZone}
  </bdi>
);

/** What Klasso knows about the school. Its name and its type are changed by the support. */
export default function EstablishmentPage() {
  const t = useTranslations('settings');
  const tFields = useTranslations('fields');
  const locale = useLocale();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  if (!user || !tenant) return null;

  return (
    <div className={cn(SETTINGS_COLUMN, 'space-y-8')}>
      <PageHeader title={t('school.title')} description={t('school.intro')} />

      <SettingsSection title={t('school.facts')}>
        <Facts
          facts={[
            [tFields('schoolName'), tenant.name],
            [tFields('schoolType'), tFields(`schoolTypes.${tenant.type}`)],
            [t('school.language'), languageTitle(tenant.locale, locale)],
            [t('school.timeZone'), asNamed(tenant.timezone)],
            [t('school.reference'), ltr(tenant.id)],
          ]}
        />
        <p className="text-sm text-muted-foreground">
          {t.rich('school.askSupport', { email: SUPPORT_EMAIL, mail: mailToSupport })}
        </p>
      </SettingsSection>

      <SchoolAddresses slug={tenant.slug} />

      <SettingsSection title={t('look.title')} intro={t('look.intro')}>
        <Button asChild variant="outline">
          <Link href="/settings/branding">{t('school.changeLook')}</Link>
        </Button>
      </SettingsSection>

      <SchoolContact />

      <EmployerSection />

      <SettingsSection title={t('school.you')}>
        <Facts
          facts={[
            [t('school.fullName'), `${user.firstName} ${user.lastName}`],
            [tFields('email'), ltr(user.email)],
            [t('school.role'), tFields('roles.SCHOOL_ADMIN')],
          ]}
        />
      </SettingsSection>
    </div>
  );
}

function Facts({ facts }: { facts: readonly (readonly [name: string, value: ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {facts.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{name}</dt>
          <dd className="break-words font-medium text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
