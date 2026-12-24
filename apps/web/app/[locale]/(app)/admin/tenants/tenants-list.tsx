'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';

import { Link } from '@/i18n/routing';
import { DirectionBadge, directionState } from '@/components/admin/school-direction';
import { SCHOOL_TYPE_LABELS } from '@/components/admin/school-types';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { listTenants } from '@/lib/api/admin-tenants';
import { useAuthStore } from '@/lib/auth/use-auth-store';

export function TenantsList() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'tenants'],
    queryFn: () => listTenants(accessToken!),
    enabled: !!accessToken,
  });

  const rows = data ?? [];

  return (
    <ResourceListPage
      title="Écoles"
      description="Les établissements qui utilisent Klasso, et où en est leur direction."
      action={
        <Button asChild variant="accent">
          <Link href="/admin/tenants/new">Nouvelle école</Link>
        </Button>
      }
      isLoading={isLoading}
      isError={isError}
      isEmpty={rows.length === 0}
      onRetry={() => void refetch()}
      errorMessage="Impossible de charger les établissements."
      emptyTitle="Aucun établissement"
      emptyDescription="Les écoles créées sur la plateforme apparaîtront ici."
      emptyIcon={<Building2 className="h-8 w-8" aria-hidden="true" />}
      skeletonCols={5}
    >
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="min-w-full divide-y divide-border">
          <thead className="bg-muted/50">
            <tr>
              <Th>École</Th>
              <Th>Code école</Th>
              <Th>Type</Th>
              <Th>Comptes</Th>
              <Th>Direction</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((school) => (
              <tr key={school.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 text-sm font-medium">
                  <Link
                    href={`/admin/tenants/${school.id}`}
                    className="text-primary hover:underline"
                  >
                    {school.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">{school.slug}</td>
                <td className="px-4 py-3 text-sm">{SCHOOL_TYPE_LABELS[school.type]}</td>
                <td className="px-4 py-3 text-sm">{school.usersCount}</td>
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
