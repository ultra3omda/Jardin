'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import { ltr } from '@/components/admin/left-to-right';
import { DirectionBadge, directionState } from '@/components/admin/school-direction';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { listTenants, type TenantSummary } from '@/lib/api/admin-tenants';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

const NEW_SCHOOL = '/admin/tenants/new';

export function TenantsList() {
  const t = useTranslations('platform');
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['admin', 'tenants'],
    queryFn: () => listTenants(accessToken!),
    enabled: !!accessToken,
  });

  const rows = data ?? [];
  // One filled button on the screen: with no school yet, it stands in the empty page.
  const isKnownEmpty = data?.length === 0;

  return (
    <ResourceListPage
      title={t('schools.title')}
      description={t('schools.intro')}
      action={
        isKnownEmpty ? undefined : (
          <Button asChild>
            <Link href={NEW_SCHOOL}>{t('newSchool.title')}</Link>
          </Button>
        )
      }
      isLoading={isLoading}
      isError={isLoadingError}
      isEmpty={rows.length === 0}
      onRetry={() => void refetch()}
      errorMessage={t('schools.notLoaded')}
      emptyTitle={t('schools.none')}
      emptyDescription={t('schools.noneText')}
      emptyAction={{ label: t('newSchool.title'), href: NEW_SCHOOL }}
      emptyIcon={<Building2 className="h-8 w-8" aria-hidden="true" />}
      skeletonCols={5}
    >
      <SchoolsTable schools={rows} />
    </ResourceListPage>
  );
}

function SchoolsTable({ schools }: { schools: TenantSummary[] }) {
  const t = useTranslations('platform');
  const tSchools = useTranslations('schools');
  const tFields = useTranslations('fields');
  const { number } = useFormats();
  return (
    <Table label={t('schools.title')}>
      <TableHead>
        <Th>{tSchools('school')}</Th>
        <Th>{tFields('schoolCode')}</Th>
        <Th>{tFields('type')}</Th>
        <Th isNumber>{t('schools.accounts')}</Th>
        <Th>{tSchools('direction.title')}</Th>
      </TableHead>
      <TableBody>
        {schools.map((school) => (
          // The whole row opens the school; its name stays a link, for who reads without seeing.
          <Tr key={school.id} href={`/admin/tenants/${school.id}`}>
            <Td className="min-w-48 font-semibold">
              <Link href={`/admin/tenants/${school.id}`} className="text-primary hover:underline">
                {school.name}
              </Link>
            </Td>
            <Td className="text-muted-foreground">{ltr(school.slug)}</Td>
            <Td className="text-foreground">{tFields(`schoolTypes.${school.type}`)}</Td>
            <Td isNumber className="text-foreground">
              {number(school.usersCount)}
            </Td>
            <Td>
              <DirectionBadge state={directionState(school.adminOnboarded, school.inviteStatus)} />
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}
