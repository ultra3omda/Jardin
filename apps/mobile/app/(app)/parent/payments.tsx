import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { Card, EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { InvoiceCard } from '@/components/billing/invoice-card';
import type { Invoice } from '@/lib/api/billing';
import { useMyInvoices } from '@/lib/api/parent';
import { sumOutstanding } from '@/lib/billing/outstanding';
import { formatAmount } from '@/lib/school/money';

/** Les factures des enfants du parent, en lecture seule. */
export default function ParentPaymentsScreen() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMyInvoices();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      {isLoading ? (
        <PaymentsSkeleton />
      ) : !data ? (
        <ErrorState message={t('payments.notLoaded')} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="card-outline"
          title={t('payments.none')}
          description={t('payments.nothingDue')}
        />
      ) : (
        <>
          <Balance invoices={data.items} />
          {data.items.map((invoice) => (
            <InvoiceCard key={invoice.id} invoice={invoice} />
          ))}
          <Text style={{ fontSize: 12, color: colors.ink[500], textAlign: 'center', marginTop: 8 }}>
            {t('payments.payAtSchool')}
          </Text>
        </>
      )}
    </ScrollView>
  );
}

function PaymentsSkeleton() {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 12 }}
    >
      <Skeleton height={64} radius={radius.lg} />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={88} radius={radius.lg} />
      ))}
    </View>
  );
}

function Balance({ invoices }: { invoices: Invoice[] }) {
  const { t } = useTranslation();
  const due = sumOutstanding(invoices);
  if (due <= 0) return null;
  return (
    <Card style={{ marginBottom: 14, backgroundColor: colors.paper[100] }}>
      <Text style={{ fontSize: 13, color: colors.ink[500] }}>{t('payments.balance')}</Text>
      <Text style={{ fontSize: 22, fontWeight: '800', color: colors.warning, marginTop: 2 }}>
        {formatAmount(due)}
      </Text>
    </Card>
  );
}
