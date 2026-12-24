import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { Card, EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { FamilyInvoice } from '@/components/billing/family-invoice';
import type { Invoice } from '@/lib/api/billing';
import { useMyInvoices } from '@/lib/api/parent';
import { sumOutstanding } from '@/lib/billing/outstanding';
import { canSaveFiles } from '@/lib/save-file';
import { formatAmount } from '@/lib/school/money';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** What a family has paid and still has to pay, for all its children. */
export default function ParentPaymentsScreen() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMyInvoices();
  const refreshControl = useRefreshControl(refetch);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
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
        <FamilyAccount invoices={data.items} />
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

function FamilyAccount({ invoices }: { invoices: Invoice[] }) {
  const { t } = useTranslation();
  const due = sumOutstanding(invoices);
  const notes = [
    due > 0 && t('payments.payAtSchool'),
    !canSaveFiles() && t('payments.onTheSite'),
  ].filter((text): text is string => Boolean(text));
  return (
    <>
      {due > 0 ? (
        <Balance due={due} late={sumOutstanding(invoices.filter(({ isOverdue }) => isOverdue))} />
      ) : null}
      {invoices.map((invoice) => (
        <FamilyInvoice key={invoice.id} invoice={invoice} />
      ))}
      {notes.map((text) => (
        <Text
          key={text}
          style={{ fontSize: 12, color: colors.ink[500], textAlign: 'center', marginTop: 8 }}
        >
          {text}
        </Text>
      ))}
    </>
  );
}

function Balance({ due, late }: { due: number; late: number }) {
  const { t } = useTranslation();
  return (
    <Card style={{ marginBottom: 14, backgroundColor: colors.paper[100] }}>
      <Text style={{ fontSize: 13, color: colors.ink[500] }}>{t('payments.balance')}</Text>
      <Text style={{ fontSize: 22, fontWeight: '800', color: colors.warning, marginTop: 2 }}>
        {formatAmount(due)}
      </Text>
      {late > 0 ? (
        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.danger, marginTop: 2 }}>
          {t('common.labelled', { label: t('finance.late'), value: formatAmount(late) })}
        </Text>
      ) : null}
    </Card>
  );
}
