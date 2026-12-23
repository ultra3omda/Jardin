'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2 } from 'lucide-react';

import { SchoolAddresses } from '@/components/admin/school-addresses';
import { SchoolSection } from '@/components/admin/school-section';
import { SCHOOL_TYPE_LABELS } from '@/components/admin/school-types';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import { AdminApiError, getTenant, type TenantSummary } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { languageName } from '@/lib/ui/code-names';
import { formatEventDay } from '@/lib/ui/format-day';

import { DirectionSection } from './direction-section';
import { OwnAddressSection } from './own-address-section';

export function TenantDetail({ id }: { id: string }) {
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
        title="École introuvable"
        description="Cet établissement n'existe pas ou n'existe plus."
        action={{ label: 'Toutes les écoles', href: '/admin/tenants' }}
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
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/admin/tenants"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          Toutes les écoles
        </Link>
        <PageHeader title={school.name} description={`Code école : ${school.slug}`} />
      </div>
      <DirectionSection school={school} />
      <SchoolSection title="Établissement">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Fact label="Type" value={SCHOOL_TYPE_LABELS[school.type]} />
          <Fact label="Langue" value={languageName(school.locale)} />
          <Fact label="Comptes" value={String(school.usersCount)} />
          <Fact label="Créé le" value={formatEventDay(school.createdAt)} />
        </dl>
      </SchoolSection>
      <SchoolAddresses slug={school.slug} />
      <OwnAddressSection school={school} />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium first-letter:uppercase">{value}</dd>
    </div>
  );
}
