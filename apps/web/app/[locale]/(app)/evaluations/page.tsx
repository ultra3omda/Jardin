'use client';

import { ClipboardList } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useEvaluations, type Evaluation, type EvaluationFilters } from '@/lib/api/evaluations';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { DeleteEvaluationDialog } from './delete-evaluation-dialog';
import { EditEvaluationDialog } from './edit-evaluation-dialog';
import { EvaluationFilterBar } from './evaluation-filters';
import { EvaluationsTable } from './evaluations-table';
import { NewEvaluationDialog } from './new-evaluation-dialog';

const FIRST_PAGE = 1;

type OpenDialog = { kind: 'new' } | { kind: 'edit' | 'delete'; evaluation: Evaluation };

export default function EvaluationsPage() {
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = role === 'SCHOOL_ADMIN' || role === 'TEACHER';
  const [filters, setFilters] = useState<EvaluationFilters>({ page: FIRST_PAGE });
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const close = () => setDialog(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Évaluations"
        description="Celles de cette année. Pour revoir une année passée, choisissez une de ses classes ou de ses périodes."
        actions={
          canWrite && (
            <Button variant="accent" onClick={() => setDialog({ kind: 'new' })}>
              + Nouvelle évaluation
            </Button>
          )
        }
      />
      <EvaluationFilterBar filters={filters} onChange={setFilters} />
      <EvaluationList
        filters={filters}
        canWrite={canWrite}
        onPage={(page) => setFilters({ ...filters, page })}
        onOpen={setDialog}
      />
      {dialog?.kind === 'new' && <NewEvaluationDialog preset={filters} onClose={close} />}
      {dialog?.kind === 'edit' && (
        <EditEvaluationDialog evaluation={dialog.evaluation} onClose={close} />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteEvaluationDialog evaluation={dialog.evaluation} onClose={close} />
      )}
    </div>
  );
}

interface EvaluationListProps {
  filters: EvaluationFilters;
  canWrite: boolean;
  onPage: (page: number) => void;
  onOpen: (dialog: OpenDialog) => void;
}

function EvaluationList({ filters, canWrite, onPage, onOpen }: EvaluationListProps) {
  const { data, isError, refetch } = useEvaluations(filters);
  const page = filters.page ?? FIRST_PAGE;
  const pages = data ? Math.max(FIRST_PAGE, Math.ceil(data.total / data.pageSize)) : page;
  // The last evaluation of the last page was deleted.
  useEffect(() => {
    if (page > pages) onPage(pages);
  }, [page, pages, onPage]);

  if (!data) {
    return isError ? (
      <ErrorRetry message="Impossible de charger les évaluations." onRetry={refetch} />
    ) : (
      <TableSkeleton rows={5} cols={8} />
    );
  }
  if (data.items.length === 0) {
    const isFiltered = Boolean(filters.classId || filters.gradePeriodId || filters.subjectId);
    return (
      <EmptyState
        icon={<ClipboardList className="h-8 w-8" aria-hidden="true" />}
        title="Aucune évaluation"
        description={
          isFiltered
            ? 'Aucune évaluation ne correspond à ces choix.'
            : 'Créez une évaluation pour commencer la saisie des notes.'
        }
      />
    );
  }
  return (
    <>
      <EvaluationsTable
        evaluations={data.items}
        canWrite={canWrite}
        onEdit={(evaluation) => onOpen({ kind: 'edit', evaluation })}
        onDelete={(evaluation) => onOpen({ kind: 'delete', evaluation })}
      />
      <Pages total={data.total} page={page} pages={pages} onPage={onPage} />
    </>
  );
}

function Pages({
  total,
  page,
  pages,
  onPage,
}: {
  total: number;
  page: number;
  pages: number;
  onPage: (page: number) => void;
}) {
  if (pages === FIRST_PAGE) return null;
  return (
    <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
      <span className="text-muted-foreground">
        {`${total} évaluations · page ${page}/${pages}`}
      </span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page === FIRST_PAGE}
          onClick={() => onPage(page - 1)}
        >
          ← Précédent
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Suivant →
        </Button>
      </div>
    </nav>
  );
}
