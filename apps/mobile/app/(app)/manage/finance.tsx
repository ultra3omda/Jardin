import type { PaymentMethod } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Fab, colors } from '@klasso/ui-mobile';
import { InvoiceCard } from '@/components/billing/invoice-card';
import { InvoiceTotals } from '@/components/billing/invoice-totals';
import { NewInvoiceSheet } from '@/components/billing/new-invoice-sheet';
import { PaymentSheet } from '@/components/billing/payment-sheet';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { Notice } from '@/components/ui/notice';
import { SearchableList } from '@/components/ui/searchable-list';
import { useBillingStats, useInvoices, type Invoice } from '@/lib/api/billing';
import { invoiceName, numberOf } from '@/lib/billing/invoice-words';
import { useAskedInvoice } from '@/lib/billing/use-asked-invoice';
import { SPOTS } from '@/lib/illustrations';

const TABS = ['UNPAID', 'OVERDUE', 'PAID', 'ALL'] as const;
type Tab = (typeof TABS)[number];

/** The invoices of the school, those left to pay first: what a family at the desk comes for. */
export default function ManageFinanceScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('UNPAID');
  const invoices = useInvoices(tab === 'ALL' ? undefined : tab);
  const stats = useBillingStats();
  const [isCreating, setCreating] = useState(false);
  const [created, setCreated] = useState<Invoice | null>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const asked = useAskedInvoice(setPaying);

  // The totals are read again with the list: they tell of the same invoices.
  const list = { ...invoices, refetch: () => Promise.all([invoices.refetch(), stats.refetch()]) };

  function welcome(invoice: Invoice) {
    setCreating(false);
    setCreated(invoice);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <SearchableList
        list={list}
        counted={(count) => t('finance.count', { count })}
        searchLabel={t('finance.search')}
        empty={{
          ...(tab === 'ALL'
            ? { picture: SPOTS['aucune-facture'] }
            : { icon: 'card-outline' as const }),
          title: t('payments.none'),
          description: t(`finance.empty.${tab}`),
        }}
        loadError={t('payments.notLoaded')}
        renderItem={(invoice) => (
          <InvoiceCard invoice={invoice}>
            {invoice.balance > 0 ? (
              <View style={{ marginTop: 12 }}>
                <Button
                  label={t('finance.receive')}
                  accessibilityLabel={t('finance.receiveFor', { title: invoiceName(invoice) })}
                  variant="secondary"
                  onPress={() => {
                    setCreated(null);
                    setPaying(invoice);
                  }}
                />
              </View>
            ) : null}
          </InvoiceCard>
        )}
      >
        {created ? (
          <Notice tone="success" text={t('finance.created', { number: numberOf(created) })} />
        ) : null}
        {asked.isUnread ? <Notice tone="error" text={t('payments.notLoaded')} /> : null}
        {invoices.isError ? null : <InvoiceTotals stats={stats} />}
        <SegmentedTabs
          tabs={TABS.map((value) => ({ value, label: t(`finance.tabs.${value}`) }))}
          value={tab}
          onChange={setTab}
        />
      </SearchableList>

      <Fab
        label={t('finance.new')}
        extended
        onPress={() => {
          setCreated(null);
          setCreating(true);
        }}
      />
      <NewInvoiceSheet
        visible={isCreating}
        onCreated={welcome}
        onClose={() => setCreating(false)}
      />
      {paying ? (
        <PaymentSheet
          invoice={paying}
          method={method}
          onMethodChange={setMethod}
          onClose={() => setPaying(null)}
        />
      ) : null}
    </View>
  );
}
