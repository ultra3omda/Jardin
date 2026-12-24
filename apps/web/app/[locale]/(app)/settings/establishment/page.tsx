'use client';

import { Building2, Palette, User, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { languageTitle } from '@/components/admin/language-title';
import { ltr } from '@/components/admin/left-to-right';
import { SchoolAddresses } from '@/components/admin/school-addresses';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { SUPPORT_EMAIL } from '@/lib/config/contact';

import { SchoolContact } from './school-contact';

/** In English, whatever the language of the page. */
const asNamed = (timeZone: string) => (
  <bdi dir="ltr" lang="en">
    {timeZone}
  </bdi>
);

const mailTo = (address: ReactNode) => (
  <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr" className="underline hover:text-navy-700">
    {address}
  </a>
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
    <div className="max-w-3xl space-y-6">
      <PageHeader title={t('school.title')} description={t('school.intro')} />

      <Section icon={Building2} title={t('school.facts')}>
        <Facts
          facts={[
            [tFields('schoolName'), tenant.name],
            [tFields('schoolType'), tFields(`schoolTypes.${tenant.type}`)],
            [t('school.language'), languageTitle(tenant.locale, locale)],
            [t('school.timeZone'), asNamed(tenant.timezone)],
            [t('school.reference'), ltr(tenant.id)],
          ]}
        />
        <p className="border-t bg-paper-50 px-6 py-3 text-xs text-muted-foreground">
          {t.rich('school.askSupport', { email: SUPPORT_EMAIL, mail: mailTo })}
        </p>
      </Section>

      <SchoolAddresses slug={tenant.slug} />

      <Section icon={Palette} title={t('look.title')}>
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <p className="text-sm text-muted-foreground">{t('look.intro')}</p>
          <Button asChild variant="outline">
            <Link href="/settings/branding">{t('school.changeLook')}</Link>
          </Button>
        </div>
      </Section>

      <SchoolContact />

      <Section icon={User} title={t('school.you')}>
        <Facts
          facts={[
            [t('school.fullName'), `${user.firstName} ${user.lastName}`],
            [tFields('email'), ltr(user.email)],
            [t('school.role'), tFields('roles.SCHOOL_ADMIN')],
          ]}
        />
      </Section>
    </div>
  );
}

interface SectionProps {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}

function Section({ icon: Icon, title, children }: SectionProps) {
  return (
    <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b px-6 py-4">
        <Icon className="h-5 w-5 text-ambre-500" aria-hidden="true" />
        <h2 className="text-base font-semibold text-navy-900">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Facts({ facts }: { facts: readonly (readonly [name: string, value: ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
      {facts.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="mb-1 text-sm text-muted-foreground">{name}</dt>
          <dd className="break-words text-sm font-medium text-navy-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
