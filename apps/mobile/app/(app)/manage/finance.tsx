import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { Button, EmptyState, ErrorState, Fab, colors, radius } from '@klasso/ui-mobile';
import { InvoiceCard } from '@/components/billing/invoice-card';
import { NewInvoiceSheet } from '@/components/billing/new-invoice-sheet';
import { PaymentSheet } from '@/components/billing/payment-sheet';
import { useBillingStats, useInvoices, type Invoice } from '@/lib/api/billing';
import { formatAmount } from '@/lib/school/money';

export default function ManageFinanceScreen() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useInvoices();
  const [isCreating, setIsCreating] = useState(false);
  const [paid, setPaid] = useState<Invoice | null>(null);
  const [method, setMethod] = useState('cash');

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 }}>
        <Totals />
        {isLoading ? (
          <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />
        ) : !data ? (
          <ErrorState message={t('payments.notLoaded')} onRetry={() => void refetch()} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon="card-outline"
            title={t('payments.none')}
            description={t('finance.addFirst')}
          />
        ) : (
          data.items.map((invoice) => (
            <InvoiceCard key={invoice.id} invoice={invoice}>
              {isPayable(invoice) ? (
                <View style={{ marginTop: 12 }}>
                  <Button
                    label={t('finance.receive')}
                    variant="secondary"
                    onPress={() => setPaid(invoice)}
                    accessibilityLabel={t('finance.receiveFor', { title: invoice.title })}
                  />
                </View>
              ) : null}
            </InvoiceCard>
          ))
        )}
      </ScrollView>

      <Fab label={t('finance.new')} extended onPress={() => setIsCreating(true)} />
      <NewInvoiceSheet visible={isCreating} onClose={() => setIsCreating(false)} />
      {paid ? (
        <PaymentSheet
          invoice={paid}
          method={method}
          onMethodChange={setMethod}
          onClose={() => setPaid(null)}
        />
      ) : null}
    </View>
  );
}

function isPayable({ status }: Invoice): boolean {
  return status !== 'PAID' && status !== 'CANCELLED';
}

/** What the school has billed, and what became of it. */
function Totals() {
  const { t } = useTranslation();
  const { data } = useBillingStats();
  if (!data) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
      <Total label={t('finance.billed')} amount={data.totalBilled} color={colors.status.info500} />
      <Total label={t('finance.received')} amount={data.totalPaid} color={colors.success} />
      <Total label={t('finance.awaited')} amount={data.totalPending} color={colors.warning} />
      <Total label={t('finance.late')} amount={data.totalOverdue} color={colors.danger} />
    </View>
  );
}

function Total({ label, amount, color }: { label: string; amount: number; color: string }) {
  return (
    <View
      style={{
        width: '47.5%',
        flexGrow: 1,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 12,
      }}
    >
      <Text style={{ fontSize: 12, color: colors.ink[500] }}>{label}</Text>
      <Text style={{ fontSize: 15, fontWeight: '800', color, marginTop: 4 }}>
        {formatAmount(amount)}
      </Text>
    </View>
  );
}
