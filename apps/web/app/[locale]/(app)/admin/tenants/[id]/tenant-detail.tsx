'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { languageTitle } from '@/components/admin/language-title';
import { ltr } from '@/components/admin/left-to-right';
import { SchoolAddresses } from '@/components/admin/school-addresses';
import { SchoolSection } from '@/components/admin/school-section';
import { BackLink } from '@/components/ui/back-link';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminApiError, getTenant, type TenantSummary } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

import { DirectionSection } from './direction-section';
import { OwnAddressSection } from './own-address-section';

export function TenantDetail({ id }: { id: string }) {
  const t = useTranslations('platform');
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const { data, error, refetch } = useQuery({
    queryKey: ['admin', 'tenant', id],
    queryFn: () => getTenant(requireToken(accessToken), id),
    enabled: !!accessToken,
  });

  if (data) return <SchoolPage school={data} />;
  if (error instanceof AdminApiError && error.status === 404) {
    return (
      <EmptyState
        icon={<Building2 className="h-8 w-8" aria-hidden="true" />}
        title={t('school.notFound')}
        description={errorMessage(error)}
        action={{ label: t('schools.all'), href: '/admin/tenants' }}
      />
    );
  }
  if (error) return <ErrorRetry message={errorMessage(error)} onRetry={() => void refetch()} />;
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-40 w-full rounded-lg" />
      <Skeleton className="h-28 w-full rounded-lg" />
      <Skeleton className="h-52 w-full rounded-lg" />
    </div>
  );
}

function SchoolPage({ school }: { school: TenantSummary }) {
  const t = useTranslations('platform');
  const tSchools = useTranslations('schools');
  const tFields = useTranslations('fields');
  const locale = useLocale();
  const { dayOf, number } = useFormats();
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href="/admin/tenants" label={t('schools.all')} />
        <PageHeader title={school.name} />
        <p className="text-sm text-muted-foreground">
          {tSchools.rich('codeIs', { code: school.slug, ltr })}
        </p>
      </div>
      <DirectionSection school={school} />
      <SchoolSection title={t('school.about')}>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Fact label={tFields('type')}>{tFields(`schoolTypes.${school.type}`)}</Fact>
          <Fact label={t('school.language')}>{languageTitle(school.locale, locale)}</Fact>
          <Fact label={t('schools.accounts')}>{number(school.usersCount)}</Fact>
          <Fact label={t('school.createdOn')}>{dayOf(school.createdAt)}</Fact>
        </dl>
      </SchoolSection>
      <SchoolAddresses slug={school.slug} />
      <OwnAddressSection school={school} />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">{children}</dd>
    </div>
  );
}
