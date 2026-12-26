'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { InvoiceStatusBadge } from '@/components/billing/invoice-status-badge';
import { WaitingList } from '@/components/crud/resource-list-page';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Illustration } from '@/components/ui/illustration';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import { useMyInvoices, type Invoice } from '@/lib/api/billing';
import { familyTotals } from '@/lib/billing/parent-stats';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
import { useFormats } from '@/lib/i18n/use-formats';

/** Width of the picture shown when nothing is left to pay, in pixels. */
const ALL_PAID_PICTURE_WIDTH = 88;

/** What a parent has paid and still has to pay, for all their children. */
export function FamilyInvoices() {
  const t = useTranslations('invoices');
  const { data, isLoading, refetch } = useMyInvoices();
  return (
    <div className="space-y-6">
      <PageHeader title={t('familyTitle')} description={t('childrenText')} />
      <WaitingList isLoading={isLoading} rows={4} cols={3}>
        {!data ? (
          <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
        ) : data.items.length === 0 ? (
          <EmptyState
            illustration="aucune-facture"
            title={t('none')}
            description={t('nothingDue')}
          />
        ) : (
          <FamilyAccount invoices={data.items} />
        )}
      </WaitingList>
    </div>
  );
}

/**
 * The due day of the oldest invoice that is late, as the API says which ones are. Nothing when
 * none is: `YYYY-MM-DD…` sorts as a text.
 */
export function lateSince(invoices: readonly Pick<Invoice, 'isOverdue' | 'dueDate'>[]) {
  const [oldest] = invoices
    .filter(({ isOverdue }) => isOverdue)
    .map(({ dueDate }) => dueDate)
    .sort();
  return oldest;
}

function FamilyAccount({ invoices }: { invoices: Invoice[] }) {
  const t = useTranslations('invoices');
  const { left, paid } = familyTotals(invoices);
  // Settled ones are kept, folded: a parent comes here for what is left to pay.
  const settled = invoices.filter(({ status }) => status === 'PAID');
  const others = invoices.filter(({ status }) => status !== 'PAID');
  return (
    <>
      {left > 0 ? <WhatIsOwed invoices={invoices} /> : <AllPaid paid={paid} />}
      {left > 0 && <Notice announce={false}>{t('payAtSchool')}</Notice>}
      {others.length > 0 && <InvoiceRows invoices={others} />}
      {settled.length > 0 && (
        <details className="group">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-md text-sm font-semibold text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            <ChevronRight
              className="h-4 w-4 group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90"
              aria-hidden="true"
            />
            {t('alreadyPaid', { count: settled.length })}
          </summary>
          <div className="pt-2">
            <InvoiceRows invoices={settled} />
          </div>
        </details>
      )}
    </>
  );
}

/** In one sentence: what the family owes, the part of it that is late, and its first due day. */
function WhatIsOwed({ invoices }: { invoices: Invoice[] }) {
  const t = useTranslations('invoices');
  const { day, money } = useFormats();
  const { paid, left, late } = familyTotals(invoices);
  const since = lateSince(invoices);
  const lateOnes = invoices.filter(({ isOverdue }) => isOverdue).length;
  const amount = (text: ReactNode) => (
    <strong className="whitespace-nowrap font-semibold tabular-nums">{text}</strong>
  );
  return (
    <div role="group" aria-label={t('figures')} className="space-y-1">
      <p className="text-lg leading-7 text-foreground">
        {late > 0 && since
          ? t.rich('youOweLate', {
              left: money(left),
              late: money(late),
              count: lateOnes,
              day: day(since),
              amount,
            })
          : t.rich('youOwe', { left: money(left), amount })}
      </p>
      <PaidSoFar paid={paid} />
    </div>
  );
}

function PaidSoFar({ paid }: { paid: number }) {
  const t = useTranslations('invoices');
  const { money } = useFormats();
  return (
    <p className="text-sm text-muted-foreground">
      {t.rich('paidSoFar', {
        paid: money(paid),
        amount: (text) => <span className="whitespace-nowrap tabular-nums">{text}</span>,
      })}
    </p>
  );
}

function AllPaid({ paid }: { paid: number }) {
  const t = useTranslations('invoices');
  return (
    <div role="status" className="flex items-center gap-4">
      <Illustration name="tout-est-regle" width={ALL_PAID_PICTURE_WIDTH} className="shrink-0" />
      <div>
        <p className="font-semibold text-foreground">{t('allPaid')}</p>
        <p className="text-sm text-muted-foreground">{t('allPaidText')}</p>
        {paid > 0 && <PaidSoFar paid={paid} />}
      </div>
    </div>
  );
}

function InvoiceRows({ invoices }: { invoices: Invoice[] }) {
  return (
    <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-card">
      {invoices.map((invoice) => (
        <InvoiceRow key={invoice.id} invoice={invoice} />
      ))}
    </ul>
  );
}

/**
 * A line of 64 pixels, not a table row: most parents read this on a phone. The whole line opens
 * the invoice, where its PDF and its receipts are; its title is the link that is read out.
 */
function InvoiceRow({ invoice }: { invoice: Invoice }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { day, list } = useFormats();
  const numberOf = useInvoiceNumber();
  const { id, title, studentName, dueDate } = invoice;
  const number = t('invoiceNumber', { number: numberOf(invoice) });
  /** What the language puts between two things of a list: « , » or « ، ». */
  const comma = list(['', '']);

  return (
    <li className="relative flex min-h-16 items-center gap-3 px-4 py-3 focus-within:bg-accent hover:bg-accent sm:gap-4">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-foreground">
          <Link
            href={`/payments/${id}`}
            // Stretched over the line: a press anywhere on it opens the invoice.
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
          >
            {title}
          </Link>
        </h2>
        <p className="text-sm text-muted-foreground">
          {studentName}
          {studentName && comma}
          {/* A number is not cut at its dash, however narrow the phone. */}
          <span className="whitespace-nowrap">{number}</span>
        </p>
        <p className="text-sm tabular-nums text-muted-foreground">
          {tCommon('labelled', { label: t('dueDate'), value: day(dueDate) })}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <RowAmount invoice={invoice} />
        <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />
      </div>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-muted-foreground rtl:rotate-180"
        aria-hidden="true"
      />
    </li>
  );
}

/**
 * What is left to pay, and out of what when a part of it is paid. Of an invoice that asks for
 * nothing more, paid or cancelled, the amount it was for: its state is said under it.
 */
function RowAmount({ invoice }: { invoice: Invoice }) {
  const t = useTranslations('invoices');
  const { money } = useFormats();
  const { amount, balance, currency, paidAmount } = invoice;
  const isOwed = balance > 0;
  return (
    <div className="text-end tabular-nums">
      <p className={isOwed ? 'text-sm text-muted-foreground' : 'sr-only'}>
        {isOwed ? t('left') : t('amount')}
      </p>
      <p className="whitespace-nowrap font-semibold text-foreground">
        {money(isOwed ? balance : amount, currency)}
      </p>
      {isOwed && paidAmount > 0 && (
        <p className="whitespace-nowrap text-sm text-muted-foreground">
          {t('outOf', { total: money(amount, currency) })}
        </p>
      )}
    </div>
  );
}
