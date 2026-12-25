'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { BackLink } from '@/components/ui/back-link';
import { PageHeader } from '@/components/ui/page-header';
import { WrittenText } from '@/components/ui/written-text';
import type { Invoice, InvoicePayment } from '@/lib/api/billing';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
import { useFormats } from '@/lib/i18n/use-formats';

import { Figures } from './figures';
import { InvoiceStatusBadge } from './invoice-status-badge';
import { PaymentHistory } from './payment-history';

interface Props {
  invoice: Invoice;
  back: { href: string; label: string };
  actions: ReactNode;
  /** Undoes a payment entered by mistake; only the direction does. */
  onUndo?: (payment: InvoicePayment) => void;
}

/** The page of an invoice, the same for the direction and for the family it is sent to. */
export function InvoiceView({ invoice, back, actions, onUndo }: Props) {
  const t = useTranslations('invoices');
  const { day, dayOf, list, money } = useFormats();
  const numberOf = useInvoiceNumber();
  const { title, studentName, className, currency, notes, status } = invoice;
  const forWhom = [title, studentName, className].filter((part): part is string => Boolean(part));

  return (
    <div className="space-y-6">
      <BackLink href={back.href} label={back.label} />
      <PageHeader
        title={t('invoiceNumber', { number: numberOf(invoice) })}
        description={list(forWhom)}
        actions={actions}
      />
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <InvoiceStatusBadge status={status} isOverdue={invoice.isOverdue} />
        <span>{t('createdOn', { day: dayOf(invoice.createdAt) })}</span>
      </div>

      {status === 'CANCELLED' ? (
        <p className="text-sm">{t('isCancelled')}</p>
      ) : (
        <Figures
          label={t('amount')}
          figures={[
            { label: t('amount'), value: money(invoice.amount, currency) },
            { label: t('paid'), value: money(invoice.paidAmount, currency) },
            { label: t('left'), value: money(invoice.balance, currency) },
            { label: t('dueDate'), value: day(invoice.dueDate) },
          ]}
        />
      )}

      <Section title={t('lines')}>
        <InvoiceLines invoice={invoice} />
      </Section>
      <Section title={t('history')}>
        <PaymentHistory invoice={invoice} onUndo={onUndo} />
      </Section>
      {notes && (
        <Section title={t('notes')}>
          <WrittenText className="max-w-prose text-sm">{notes}</WrittenText>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-navy-900">{title}</h2>
      {children}
    </section>
  );
}

/** A phone has no room for four columns of amounts: it reads two of them under the label. */
const WIDE_ONLY = 'hidden sm:table-cell';

function InvoiceLines({ invoice: { items, currency } }: { invoice: Invoice }) {
  const t = useTranslations('invoices');
  const { money, number } = useFormats();
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{t('noLines')}</p>;
  return (
    <DataTable
      label={t('lines')}
      columns={[
        { name: t('line') },
        { name: t('quantity'), isNumber: true, className: WIDE_ONLY },
        { name: t('unitPrice'), isNumber: true, className: WIDE_ONLY },
        { name: t('amount'), isNumber: true },
      ]}
    >
      {items.map(({ id, label, quantity, unitPrice, amount }) => (
        <DataRow key={id}>
          <DataCell>
            {label}
            <p className="tabular-nums text-muted-foreground sm:hidden">
              {t('quantityAndPrice', {
                quantity: number(quantity),
                price: money(unitPrice, currency),
              })}
            </p>
          </DataCell>
          <DataCell isNumber className={WIDE_ONLY}>
            {number(quantity)}
          </DataCell>
          <DataCell isNumber className={WIDE_ONLY}>
            {money(unitPrice, currency)}
          </DataCell>
          <DataCell isNumber>{money(amount, currency)}</DataCell>
        </DataRow>
      ))}
    </DataTable>
  );
}
