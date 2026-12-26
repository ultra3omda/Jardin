'use client';

import { useTranslations } from 'next-intl';

import { Figures } from '@/components/billing/figures';
import { InvoicePdf } from '@/components/billing/invoice-pdf';
import { InvoiceStatusBadge } from '@/components/billing/invoice-status-badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Illustration } from '@/components/ui/illustration';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { useMyInvoices, type Invoice } from '@/lib/api/billing';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
import { familyTotals } from '@/lib/billing/parent-stats';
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
      {isLoading ? (
        <TableSkeleton rows={4} cols={3} />
      ) : !data ? (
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
    </div>
  );
}

function FamilyAccount({ invoices }: { invoices: Invoice[] }) {
  const t = useTranslations('invoices');
  const { money } = useFormats();
  const { paid, left, late } = familyTotals(invoices);
  return (
    <>
      <Figures
        label={t('figures')}
        figures={[
          { label: t('left'), value: money(left) },
          { label: t('late'), value: money(late) },
          { label: t('paid'), value: money(paid) },
        ]}
      />
      {left > 0 ? (
        <p className="text-sm text-muted-foreground">{t('payAtSchool')}</p>
      ) : (
        <div role="status" className="flex items-center gap-4 rounded-xl border bg-card p-4">
          <Illustration name="tout-est-regle" width={ALL_PAID_PICTURE_WIDTH} className="shrink-0" />
          <div>
            <p className="font-semibold text-navy-900">{t('allPaid')}</p>
            <p className="text-sm text-muted-foreground">{t('allPaidText')}</p>
          </div>
        </div>
      )}
      <ul className="grid gap-4 lg:grid-cols-2">
        {invoices.map((invoice) => (
          <InvoiceCard key={invoice.id} invoice={invoice} />
        ))}
      </ul>
    </>
  );
}

/** A card, not a row: most parents read this on a phone. */
function InvoiceCard({ invoice }: { invoice: Invoice }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { day, list, money } = useFormats();
  const numberOf = useInvoiceNumber();
  const { id, title, studentName, amount, balance, currency, dueDate } = invoice;
  const number = t('invoiceNumber', { number: numberOf(invoice) });

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold text-navy-900">{title}</h2>
          <p className="text-sm text-muted-foreground">
            {studentName ? list([studentName, number]) : number}
          </p>
        </div>
        <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />
      </div>
      {/* As many columns as the card holds: no amount is wider than 10rem. */}
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3 text-sm">
        <Fact label={t('left')} value={money(balance, currency)} />
        <Fact label={t('amount')} value={money(amount, currency)} />
        <Fact label={t('dueDate')} value={day(dueDate)} />
      </dl>
      <div className="mt-auto flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link
            href={`/payments/${id}`}
            aria-label={tCommon('labelled', { label: t('view'), value: title })}
          >
            {t('view')}
          </Link>
        </Button>
        <InvoicePdf invoice={invoice} />
      </div>
    </li>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums text-navy-900">{value}</dd>
    </div>
  );
}
