'use client';

import { useTranslations } from 'next-intl';

import { InvoiceStatusBadge } from '@/components/billing/invoice-status-badge';
import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { Button } from '@/components/ui/button';
import { RowLink, UnderName, WIDE_ONLY } from '@/components/ui/data-table';
import type { Invoice } from '@/lib/api/billing';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

interface Props {
  invoices: Invoice[];
  /** Opens the window that records a payment. */
  onReceive: (invoice: Invoice) => void;
}

/** The invoices as the direction follows them: what is left to pay beside what was asked. */
export function InvoiceTable({ invoices, onReceive }: Props) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const tFields = useSchoolTexts('fields');
  return (
    <DataTable
      label={t('title')}
      columns={[
        { name: t('invoice') },
        { name: tFields('student'), className: WIDE_ONLY },
        { name: t('dueDate'), className: WIDE_ONLY },
        { name: t('amount'), isNumber: true, className: WIDE_ONLY },
        { name: t('left'), isNumber: true, className: WIDE_ONLY },
        { name: tFields('status'), className: WIDE_ONLY },
        { name: tCommon('actions'), isActions: true },
      ]}
    >
      {invoices.map((invoice) => (
        <InvoiceRow key={invoice.id} invoice={invoice} onReceive={() => onReceive(invoice)} />
      ))}
    </DataTable>
  );
}

function InvoiceRow({ invoice, onReceive }: { invoice: Invoice; onReceive: () => void }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { day, list, money } = useFormats();
  const { id, number, title, studentName, className, currency } = invoice;
  const shown = number ?? t('withoutNumber');
  // Its name says what is read on it, and which one it is among those without a number.
  const named = tCommon('labelled', {
    label: t('view'),
    value: number ?? list([shown, title]),
  });
  const status = <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />;
  const about = (label: string) => tCommon('labelled', { label, value: number ?? title });

  return (
    // A click anywhere on the row opens the invoice, and its number is the link that the keyboard
    // and a screen reader find. Its one button records a payment, and only while one is due.
    <DataRow href={`/billing/${id}`}>
      <DataCell>
        <p className="whitespace-nowrap font-medium text-foreground">
          <RowLink label={named}>{shown}</RowLink>
        </p>
        <p className="text-muted-foreground">{title}</p>
        <UnderName>{list([studentName, day(invoice.dueDate)])}</UnderName>
        <UnderName>
          {invoice.balance > 0 && (
            <p className="font-medium tabular-nums text-foreground">
              {tCommon('labelled', { label: t('left'), value: money(invoice.balance, currency) })}
            </p>
          )}
          {invoice.balance !== invoice.amount && (
            <p className="tabular-nums">
              {tCommon('labelled', { label: t('amount'), value: money(invoice.amount, currency) })}
            </p>
          )}
          {status}
        </UnderName>
      </DataCell>
      <DataCell className={WIDE_ONLY}>
        <p>{studentName ?? '—'}</p>
        {className && <p className="text-muted-foreground">{className}</p>}
      </DataCell>
      <DataCell className={cn(WIDE_ONLY, 'whitespace-nowrap')}>{day(invoice.dueDate)}</DataCell>
      <DataCell isNumber className={WIDE_ONLY}>
        {money(invoice.amount, currency)}
      </DataCell>
      <DataCell isNumber className={cn(WIDE_ONLY, 'font-medium text-foreground')}>
        {money(invoice.balance, currency)}
      </DataCell>
      <DataCell className={WIDE_ONLY}>{status}</DataCell>
      <DataCell>
        <div className="flex justify-end">
          {invoice.balance > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={about(t('receiveIt'))}
              onClick={onReceive}
            >
              {t('receiveIt')}
            </Button>
          )}
        </div>
      </DataCell>
    </DataRow>
  );
}
