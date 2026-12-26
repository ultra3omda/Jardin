'use client';

import { useTranslations } from 'next-intl';

import { InvoiceStatusBadge } from '@/components/billing/invoice-status-badge';
import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { Button } from '@/components/ui/button';
import { RowLink } from '@/components/ui/data-table';
import type { Invoice } from '@/lib/api/billing';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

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
        { name: tFields('student') },
        { name: t('dueDate') },
        { name: t('amount'), isNumber: true },
        { name: t('left'), isNumber: true },
        { name: tFields('status') },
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
      </DataCell>
      <DataCell>
        <p>{studentName ?? '—'}</p>
        {className && <p className="text-muted-foreground">{className}</p>}
      </DataCell>
      <DataCell className="whitespace-nowrap">{day(invoice.dueDate)}</DataCell>
      <DataCell isNumber>{money(invoice.amount, currency)}</DataCell>
      <DataCell isNumber className="font-medium text-foreground">
        {money(invoice.balance, currency)}
      </DataCell>
      <DataCell>
        <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />
      </DataCell>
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
