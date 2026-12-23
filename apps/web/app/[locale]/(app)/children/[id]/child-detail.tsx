'use client';

import { DetailPage } from '@/components/crud/detail-page';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { getMyChildren } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';

import { AttendancePanel, GradesPanel, OverviewPanel } from './child-panels';

/** One of the children of the parent who is signed in. */
export function ChildDetail({ id }: { id: string }) {
  const { data, isError, refetch } = useResource(['students', 'my-children'], getMyChildren);

  if (isError) {
    return <ErrorRetry message="Impossible de charger la fiche de l’enfant." onRetry={refetch} />;
  }
  if (!data) return <TableSkeleton rows={4} cols={2} />;

  const child = data.find((one) => one.id === id);
  if (!child) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard" className="text-sm font-medium text-primary hover:underline">
          ← Retour
        </Link>
        <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
          Enfant introuvable.
        </div>
      </div>
    );
  }

  const initials = `${child.firstName[0] ?? ''}${child.lastName[0] ?? ''}`.toUpperCase();
  return (
    <DetailPage
      backHref="/dashboard"
      backLabel="Mes enfants"
      title={`${child.firstName} ${child.lastName}`}
      subtitle={child.className ?? 'Classe non assignée'}
      avatar={{ initials, className: 'bg-pink-100 text-pink-700' }}
      tabs={[
        { id: 'overview', label: 'Infos' },
        { id: 'grades', label: 'Notes' },
        { id: 'attendance', label: 'Présences' },
      ]}
      panels={{
        overview: <OverviewPanel />,
        grades: <GradesPanel child={child} />,
        attendance: <AttendancePanel child={child} />,
      }}
    />
  );
}
