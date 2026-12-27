'use client';

import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { Button } from '@/components/ui/button';
import { WIDE_ONLY } from '@/components/ui/data-table';
import { Link } from '@/i18n/routing';
import type { UnpaidInstalment } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

import { OwedForCell, PupilCell } from '../_components/fee-cells';

const BOX = 'h-4 w-4 accent-primary';

interface Props {
  instalments: UnpaidInstalment[];
  /** Ids of instalments. */
  chosen: ReadonlySet<string>;
  isAllChosen: boolean;
  onChooseAll: (isChosen: boolean) => void;
  onChoose: (id: string, isChosen: boolean) => void;
  onInvoice: (instalment: UnpaidInstalment) => void;
}

/** Who owes what since when. What is on an invoice can be collected, the rest can be invoiced. */
export function UnpaidRows(props: Props) {
  const { instalments, chosen, isAllChosen, onChooseAll, onChoose, onInvoice } = props;
  const t = useSchoolTexts('unpaid');
  const tFees = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const columns = [
    {
      name: tCommon('selectAll'),
      control: (
        <input
          type="checkbox"
          aria-label={tCommon('selectAll')}
          className={BOX}
          checked={isAllChosen}
          onChange={(event) => onChooseAll(event.target.checked)}
        />
      ),
    },
    { name: tField('student') },
    { name: tFees('fee'), className: WIDE_ONLY },
    { name: t('dueDate'), className: WIDE_ONLY },
    { name: t('left'), isNumber: true, className: WIDE_ONLY },
    { name: tCommon('actions'), isActions: true },
  ];
  return (
    <DataTable label={t('title')} columns={columns}>
      {instalments.map((instalment) => (
        <Row
          key={instalment.installmentId}
          instalment={instalment}
          isChosen={chosen.has(instalment.installmentId)}
          onChoose={(isChosen) => onChoose(instalment.installmentId, isChosen)}
          onInvoice={() => onInvoice(instalment)}
        />
      ))}
    </DataTable>
  );
}

interface RowProps {
  instalment: UnpaidInstalment;
  isChosen: boolean;
  onChoose: (isChosen: boolean) => void;
  onInvoice: () => void;
}

function Row({ instalment, isChosen, onChoose, onInvoice }: RowProps) {
  const t = useSchoolTexts('unpaid');
  const tCommon = useTranslations('common');
  const { day, list, money } = useFormats();
  const { studentName, feeName, label, dueDate, amount, installmentAmount, invoiceId } = instalment;
  const what = list([studentName, feeName, label]);
  const left = (
    <>
      <span className="block font-medium text-foreground">{money(amount)}</span>
      {amount < installmentAmount && (
        <span className="block text-muted-foreground">
          {t('outOf', { amount: money(installmentAmount) })}
        </span>
      )}
    </>
  );
  const nameOf = (action: string) => tCommon('labelled', { label: action, value: what });
  return (
    <DataRow>
      <DataCell>
        <input
          type="checkbox"
          aria-label={t('select', { what })}
          className={BOX}
          checked={isChosen}
          onChange={(event) => onChoose(event.target.checked)}
        />
      </DataCell>
      <PupilCell
        {...instalment}
        under={
          <>
            {list([feeName, label, day(dueDate)])}
            <span className="block tabular-nums">{left}</span>
          </>
        }
      />
      <OwedForCell what={list([feeName, label])} schoolYear={instalment.schoolYear} />
      <DataCell className={cn(WIDE_ONLY, 'whitespace-nowrap tabular-nums')}>
        {day(dueDate)}
      </DataCell>
      <DataCell isNumber className={WIDE_ONLY}>
        {left}
      </DataCell>
      <DataCell className="text-end">
        {invoiceId ? (
          <Button asChild variant="outline" size="sm">
            <Link href={`/billing/${invoiceId}?receive=1`} aria-label={nameOf(t('collect'))}>
              {t('collect')}
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={nameOf(t('invoice'))}
            onClick={onInvoice}
          >
            {t('invoice')}
          </Button>
        )}
      </DataCell>
    </DataRow>
  );
}
