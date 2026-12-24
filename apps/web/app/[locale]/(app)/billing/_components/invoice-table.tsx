'use client';

import { useTranslations } from 'next-intl';

import { InvoiceStatusBadge } from '@/components/billing/invoice-status-badge';
import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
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
  const { day, money } = useFormats();
  const { id, number, title, studentName, className, currency } = invoice;
  const about = (label: string) => tCommon('labelled', { label, value: number ?? title });

  return (
    <DataRow>
      <DataCell>
        <p className="whitespace-nowrap font-medium text-navy-900">
          {number ?? t('withoutNumber')}
        </p>
        <p className="text-muted-foreground">{title}</p>
      </DataCell>
      <DataCell>
        <p>{studentName ?? '—'}</p>
        {className && <p className="text-muted-foreground">{className}</p>}
      </DataCell>
      <DataCell className="whitespace-nowrap">{day(invoice.dueDate)}</DataCell>
      <DataCell isNumber>{money(invoice.amount, currency)}</DataCell>
      <DataCell isNumber className="font-medium">
        {money(invoice.balance, currency)}
      </DataCell>
      <DataCell>
        <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />
      </DataCell>
      <DataCell>
        <div className="flex justify-end gap-2">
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
          <Button asChild variant="outline" size="sm">
            <Link href={`/billing/${id}`} aria-label={about(t('view'))}>
              {t('view')}
            </Link>
          </Button>
        </div>
      </DataCell>
    </DataRow>
  );
}
