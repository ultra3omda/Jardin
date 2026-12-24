'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import { ltr } from '@/components/admin/left-to-right';
import { DirectionBadge, directionState } from '@/components/admin/school-direction';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { listTenants } from '@/lib/api/admin-tenants';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

export function TenantsList() {
  const t = useTranslations('platform');
  const tSchools = useTranslations('schools');
  const tFields = useTranslations('fields');
  const { number } = useFormats();
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['admin', 'tenants'],
    queryFn: () => listTenants(accessToken!),
    enabled: !!accessToken,
  });

  const rows = data ?? [];

  return (
    <ResourceListPage
      title={t('schools.title')}
      description={t('schools.intro')}
      action={
        <Button asChild variant="accent">
          <Link href="/admin/tenants/new">{t('newSchool.title')}</Link>
        </Button>
      }
      isLoading={isLoading}
      isError={isLoadingError}
      isEmpty={rows.length === 0}
      onRetry={() => void refetch()}
      errorMessage={t('schools.notLoaded')}
      emptyTitle={t('schools.none')}
      emptyDescription={t('schools.noneText')}
      emptyIcon={<Building2 className="h-8 w-8" aria-hidden="true" />}
      skeletonCols={5}
    >
      <div className="relative overflow-x-auto rounded-lg border bg-card">
        <table className="min-w-full divide-y divide-border">
          <thead className="bg-muted/50">
            <tr>
              <Th>{tSchools('school')}</Th>
              <Th>{tFields('schoolCode')}</Th>
              <Th>{tFields('type')}</Th>
              <Th>{t('schools.accounts')}</Th>
              <Th>{tSchools('direction.title')}</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((school) => (
              <tr key={school.id} className="hover:bg-muted/30">
                <td className="min-w-48 px-4 py-3 text-sm font-medium">
                  <Link
                    href={`/admin/tenants/${school.id}`}
                    className="text-primary hover:underline"
                  >
                    {school.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{ltr(school.slug)}</td>
                <td className="px-4 py-3 text-sm">{tFields(`schoolTypes.${school.type}`)}</td>
                <td className="px-4 py-3 text-sm">{number(school.usersCount)}</td>
                <td className="px-4 py-3">
                  <DirectionBadge
                    state={directionState(school.adminOnboarded, school.inviteStatus)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ResourceListPage>
  );
}

function Th({ children }: { children: string }) {
  return (
    <th scope="col" className="px-4 py-3 text-start text-xs font-semibold text-muted-foreground">
      {children}
    </th>
  );
}
