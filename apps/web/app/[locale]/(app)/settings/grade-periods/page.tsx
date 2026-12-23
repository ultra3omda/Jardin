'use client';

import { CalendarRange } from 'lucide-react';
import { useState } from 'react';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useGradePeriods, type GradePeriod } from '@/lib/api/grade-periods';
import { useDirectionOnly } from '@/lib/grades/use-direction-only';

import { GradePeriodModal } from './_components/grade-period-modal';
import { TermActionDialog, type TermAction } from './_components/term-action-dialog';
import { TermsTable } from './_components/terms-table';

/** Settings › Périodes: the terms of each school year. Closing one makes its marks final. */
export default function GradePeriodsSettingsPage() {
  return useDirectionOnly() ? <TermsSettings /> : null;
}

type OpenDialog =
  | { kind: 'edit'; term?: GradePeriod }
  | { kind: 'act'; term: GradePeriod; action: TermAction };

function TermsSettings() {
  const { data, isError, refetch } = useGradePeriods();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [refusal, setRefusal] = useState<unknown>(null);
  const open = (next: OpenDialog) => {
    setRefusal(null);
    setDialog(next);
  };
  const close = () => setDialog(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trimestres / Périodes de notation"
        description="Les dates décident de la période montrée d'abord aux enseignants et aux parents."
        actions={
          <Button variant="accent" onClick={() => open({ kind: 'edit' })}>
            Nouveau trimestre
          </Button>
        }
      />
      <Refusal error={refusal} />
      {data && data.items.length > 0 && (
        <TermsTable
          terms={data.items}
          onEdit={(term) => open({ kind: 'edit', term })}
          onAct={(action, term) => open({ kind: 'act', action, term })}
        />
      )}
      {data && data.items.length === 0 && (
        <EmptyState
          icon={<CalendarRange className="h-8 w-8" aria-hidden="true" />}
          title="Aucune période"
          description="Ajoutez les trimestres de l'année pour pouvoir saisir des notes."
        />
      )}
      {!data && isError && (
        <ErrorRetry message="Impossible de charger les périodes." onRetry={refetch} />
      )}
      {!data && !isError && <TableSkeleton rows={3} cols={6} />}
      {dialog?.kind === 'edit' && <GradePeriodModal term={dialog.term} onClose={close} />}
      {dialog?.kind === 'act' && (
        <TermActionDialog {...dialog} onRefused={setRefusal} onClose={close} />
      )}
    </div>
  );
}
