'use client';

import { ClipboardList } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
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
  const t = useTranslations('evaluations');
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = role === 'SCHOOL_ADMIN' || role === 'TEACHER';
  const [filters, setFilters] = useState<EvaluationFilters>({ page: FIRST_PAGE });
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const close = () => setDialog(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={
          canWrite && (
            <Button variant="accent" onClick={() => setDialog({ kind: 'new' })}>
              {t('new')}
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
  const t = useTranslations('evaluations');
  const { data, isError, refetch } = useEvaluations(filters);

  if (!data) {
    return isError ? (
      <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
    ) : (
      <TableSkeleton rows={5} cols={8} />
    );
  }
  if (data.total === 0) {
    const isFiltered = Boolean(filters.classId || filters.gradePeriodId || filters.subjectId);
    return (
      <EmptyState
        icon={<ClipboardList className="h-8 w-8" aria-hidden="true" />}
        title={t('none')}
        description={t(isFiltered ? 'noneFound' : 'createFirst')}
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
      <ListPagination
        page={filters.page ?? FIRST_PAGE}
        pageSize={data.pageSize}
        total={data.total}
        counted={t('count', { count: data.total })}
        onPage={onPage}
      />
    </>
  );
}
