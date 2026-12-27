'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import type { InvoiceFilter } from '@/lib/billing/invoice-filters';

import { CreateInvoiceModal } from './_components/create-invoice-modal';
import { InvoiceOverview } from './_components/invoice-overview';

/** The invoices of the school, for its direction. */
export function BillingClient({ firstFilter }: { firstFilter?: InvoiceFilter }) {
  const t = useTranslations('invoices');
  const [isCreating, setIsCreating] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('text')}
        actions={
          <Button type="button" onClick={() => setIsCreating(true)}>
            {t('new')}
          </Button>
        }
      />
      <InvoiceOverview firstFilter={firstFilter} />
      {isCreating && <CreateInvoiceModal onClose={() => setIsCreating(false)} />}
    </div>
  );
}
