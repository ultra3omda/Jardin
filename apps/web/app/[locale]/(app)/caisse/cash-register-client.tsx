'use client';

import { ArrowDownToLine, ArrowUpFromLine, Scale, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Figures, FiguresSkeleton } from '@/components/billing/figures';
import { MovementTable } from '@/components/till/movement-table';
import { TillHistory } from '@/components/till/till-history';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { useOpenTill, type Closure, type OpenTill } from '@/lib/api/cash-register';
import { useFormats } from '@/lib/i18n/use-formats';

import { AddMovementModal } from './add-movement-modal';
import { CloseSessionModal } from './close-session-modal';
import { OpenSessionModal } from './open-session-modal';
import { TillClosed } from './till-closed';

type Action = 'open' | 'movement' | 'close';

/** The till of the day: opened with what it holds, filled, counted and closed. */
export function CashRegisterClient() {
  const t = useTranslations('caisse');
  const { data: till, isLoading, refetch } = useOpenTill();
  const [action, setAction] = useState<Action | null>(null);
  // Kept here: once the till is closed, there is no open one left to show it.
  const [closed, setClosed] = useState<Closure | null>(null);
  const close = () => setAction(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('text')}
        actions={till && <TillActions onChoose={setAction} />}
      />
      {isLoading ? (
        <FiguresSkeleton />
      ) : till ? (
        <TillContent till={till} />
      ) : till === null ? (
        <EmptyState
          icon={<Wallet className="h-8 w-8" />}
          title={t('none')}
          description={t('noneText')}
          action={{ label: t('open'), onClick: () => setAction('open') }}
        />
      ) : (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      )}

      {action === 'open' && <OpenSessionModal onClose={close} />}
      {till && action === 'movement' && <AddMovementModal tillId={till.id} onClose={close} />}
      {till && action === 'close' && (
        <CloseSessionModal
          till={till}
          onClose={close}
          onClosed={(closure) => {
            close();
            setClosed(closure);
          }}
        />
      )}
      {closed && <TillClosed closure={closed} onClose={() => setClosed(null)} />}
    </div>
  );
}

function TillActions({ onChoose }: { onChoose: (action: Action) => void }) {
  const t = useTranslations('caisse');
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={() => onChoose('movement')}>
        {t('newMovement')}
      </Button>
      <Button type="button" variant="outline" onClick={() => onChoose('close')}>
        {t('close')}
      </Button>
    </div>
  );
}

function TillContent({ till }: { till: OpenTill }) {
  const t = useTranslations('caisse');
  const { money } = useFormats();
  return (
    <>
      <TillHistory till={till} />
      <Figures
        label={t('figures')}
        figures={[
          { label: t('float'), icon: Wallet, value: money(till.openingFloat) },
          { label: t('totals.INCOME'), icon: ArrowDownToLine, value: money(till.totalIncome) },
          { label: t('totals.EXPENSE'), icon: ArrowUpFromLine, value: money(till.totalExpense) },
          { label: t('expected'), icon: Scale, value: money(till.liveExpected) },
        ]}
      />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">{t('movements')}</h2>
        <MovementTable movements={till.movements} />
      </section>
    </>
  );
}
