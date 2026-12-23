import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { Card, EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import { statusLabel, type Invoice, type InvoiceStatus } from '@/lib/api/billing';
import { useMyInvoices } from '@/lib/api/parent';
import { formatDay } from '@/lib/api/school-day';
import { sumOutstanding } from '@/lib/billing/outstanding';
import { formatAmount } from '@/lib/school/money';

const STATUS_COLOR: Record<InvoiceStatus, string> = {
  PENDING: colors.warning,
  PARTIAL: colors.status.info500,
  PAID: colors.success,
  OVERDUE: colors.danger,
  CANCELLED: colors.ink[500],
};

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

function InvoiceCard({ invoice }: { invoice: Invoice }) {
  const { t } = useTranslation();
  const { title, amount, currency, status, dueDate } = invoice;
  return (
    <Card style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
        >
          {title}
        </Text>
        <StatusChip label={statusLabel(status)} color={STATUS_COLOR[status]} />
      </View>
      <Text style={{ fontSize: 14, color: colors.ink[700], marginTop: 6 }}>
        {formatAmount(amount, currency)}
      </Text>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
        {t('payments.due', { day: formatDay(dueDate) })}
      </Text>
    </Card>
  );
}
