'use client';

import { ReceiptText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { WaitingList } from '@/components/crud/resource-list-page';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { BILLING_KEY, listInvoices, type Invoice, type InvoiceFilters } from '@/lib/api/billing';
import type { InvoiceFilter } from '@/lib/billing/invoice-filters';
import { usePagedList } from '@/lib/hooks/use-paged-list';

import { InvoiceFilterBar } from './invoice-filter-bar';
import { InvoiceTable } from './invoice-table';
import { RecordPaymentModal } from './record-payment-modal';

/** Every invoice of the school, the latest first, one page at a time. */
export function InvoiceList({ firstFilter = '' }: { firstFilter?: InvoiceFilter | '' }) {
  const t = useTranslations('invoices');
  const [filters, setFilters] = useState<InvoiceFilters>({ status: firstFilter });
  const [toReceive, setToReceive] = useState<Invoice | null>(null);
  const list = usePagedList([...BILLING_KEY, 'list', filters], (token, page) =>
    listInvoices(token, { ...filters, ...page }),
  );

  const narrow = (next: InvoiceFilters) => {
    setFilters(next);
    list.onPage(1);
  };
  const clear = () => {
    narrow({});
    list.onType('');
  };
  const isNarrowed = list.typed !== '' || Object.values(filters).some(Boolean);

  return (
    <section aria-label={t('title')} className="space-y-4">
      <InvoiceFilterBar
        typed={list.typed}
        onType={list.onType}
        filters={filters}
        onChange={(change) => narrow({ ...filters, ...change })}
        onClear={isNarrowed ? clear : undefined}
      />
      {/* A quick answer shows no skeleton; one that has appeared stays long enough to be seen. */}
      <WaitingList isLoading={list.isLoading} rows={6} cols={6}>
        {list.isError ? (
          <ErrorRetry message={t('notLoaded')} onRetry={list.refetch} />
        ) : list.total === 0 ? (
          <NoInvoice filters={filters} isSearching={list.search !== ''} />
        ) : (
          <div aria-busy={list.isStale} className="space-y-4">
            <InvoiceTable invoices={list.items} onReceive={setToReceive} />
            <ListPagination
              page={list.page}
              pageSize={list.pageSize}
              total={list.total}
              counted={t('count', { count: list.total })}
              onPage={list.onPage}
            />
          </div>
        )}
      </WaitingList>
      {toReceive && <RecordPaymentModal invoice={toReceive} onClose={() => setToReceive(null)} />}
    </section>
  );
}

interface NoInvoiceProps {
  filters: InvoiceFilters;
  isSearching: boolean;
}

/** Nothing at all, nothing left to collect, or nothing that matches: three different news. */
function NoInvoice({ filters: { status, ...others }, isSearching }: NoInvoiceProps) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const icon = <ReceiptText className="h-8 w-8" />;

  const isNarrowedFurther = isSearching || Object.values(others).some(Boolean);
  if (!isNarrowedFurther && !status) {
    return (
      <EmptyState illustration="aucune-facture" title={t('none')} description={t('addFirst')} />
    );
  }
  if (!isNarrowedFurther && status === 'UNPAID') {
    return <EmptyState icon={icon} title={t('noneToCollect')} />;
  }
  return <EmptyState icon={icon} title={tCommon('nothingMatches')} />;
}
