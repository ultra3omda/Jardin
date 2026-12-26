'use client';

import { CalendarRange } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { useGradePeriods, type GradePeriod } from '@/lib/api/grade-periods';

import { WaitingTable } from '../_components/waiting-table';

import { GradePeriodModal } from './_components/grade-period-modal';
import { TermActionDialog, type TermAction } from './_components/term-action-dialog';
import { TermsTable } from './_components/terms-table';

type OpenDialog =
  | { kind: 'edit'; term?: GradePeriod }
  | { kind: 'act'; term: GradePeriod; action: TermAction };

/** Settings, Terms: the terms of each school year. Closing one makes its marks final. */
export default function GradePeriodsSettingsPage() {
  const t = useTranslations('terms');
  const { data, isError, refetch } = useGradePeriods();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [refusal, setRefusal] = useState<unknown>(null);
  const open = (next: OpenDialog) => {
    setRefusal(null);
    setDialog(next);
  };
  const close = () => setDialog(null);
  const add = { label: t('new'), onClick: () => open({ kind: 'edit' }) };
  // With no term yet, the button stands in the empty page: one main button at a time.
  const isEmpty = data?.items.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={isEmpty ? undefined : <Button onClick={add.onClick}>{add.label}</Button>}
      />
      <Refusal error={refusal} />
      {data && data.items.length > 0 && (
        <TermsTable
          terms={data.items}
          onEdit={(term) => open({ kind: 'edit', term })}
          onAct={(action, term) => open({ kind: 'act', action, term })}
        />
      )}
      {isEmpty && (
        <EmptyState
          icon={<CalendarRange className="h-8 w-8" aria-hidden="true" />}
          title={t('none')}
          description={t('noneHint')}
          action={add}
        />
      )}
      {!data && isError && <ErrorRetry message={t('notLoaded')} onRetry={refetch} />}
      {!data && !isError && <WaitingTable rows={3} cols={6} />}
      {dialog?.kind === 'edit' && <GradePeriodModal term={dialog.term} onClose={close} />}
      {dialog?.kind === 'act' && (
        <TermActionDialog {...dialog} onRefused={setRefusal} onClose={close} />
      )}
    </div>
  );
}
