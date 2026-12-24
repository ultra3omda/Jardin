'use client';

import { useState } from 'react';

import { BulkActionBar } from '@/components/crud/bulk-action-bar';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { MOST_UNPAID, type UnpaidInstalment } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { UnpaidRows } from './unpaid-rows';

const PAGE_SIZE = 50;

export type UnpaidAction = 'invoice' | 'remind';

interface Props {
  unpaid: UnpaidInstalment[];
  /** Nobody is reminded of what is not due yet. */
  canRemind: boolean;
  /** Ids of instalments. */
  chosen: ReadonlySet<string>;
  onChoose: (chosen: ReadonlySet<string>) => void;
  onAct: (action: UnpaidAction, instalments: UnpaidInstalment[]) => void;
}

/** What is owed, a page at a time. The choice is made in the whole list, not in the page. */
export function UnpaidChoice({ unpaid, canRemind, chosen, onChoose, onAct }: Props) {
  const t = useSchoolTexts('unpaid');
  const { money, number } = useFormats();
  const [page, setPage] = useState(1);
  const selected = unpaid.filter(({ installmentId }) => chosen.has(installmentId));
  const toInvoice = selected.filter(({ invoiceId }) => !invoiceId);
  const total = unpaid.reduce((sum, { amount }) => sum + amount, 0);
  const counted = t('summary', { count: unpaid.length, amount: money(total) });
  return (
    <div className="space-y-4">
      {unpaid.length >= MOST_UNPAID && (
        <p className="text-sm">{t('tooMany', { shown: number(unpaid.length) })}</p>
      )}
      <BulkActionBar count={selected.length} onClear={() => onChoose(new Set())}>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={toInvoice.length === 0}
          onClick={() => onAct('invoice', toInvoice)}
        >
          {t('invoice')}
        </Button>
        {canRemind && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onAct('remind', selected)}
          >
            {t('remind')}
          </Button>
        )}
      </BulkActionBar>
      <UnpaidRows
        instalments={unpaid.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
        chosen={chosen}
        isAllChosen={selected.length === unpaid.length}
        onChooseAll={(isChosen) =>
          onChoose(new Set(isChosen ? unpaid.map(({ installmentId }) => installmentId) : []))
        }
        onChoose={(id, isChosen) =>
          onChoose(new Set(isChosen ? [...chosen, id] : [...chosen].filter((each) => each !== id)))
        }
        onInvoice={(instalment) => onAct('invoice', [instalment])}
      />
      <ListPagination
        page={page}
        pageSize={PAGE_SIZE}
        total={unpaid.length}
        counted={counted}
        onPage={setPage}
      />
    </div>
  );
}
