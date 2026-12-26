import { useTranslation } from 'react-i18next';
import { Image, ScrollView, Text, View } from 'react-native';

import { Card, EmptyState, ErrorState, Skeleton, colors, fonts, radius } from '@klasso/ui-mobile';
import { FamilyInvoice } from '@/components/billing/family-invoice';
import type { Invoice } from '@/lib/api/billing';
import { useMyInvoices } from '@/lib/api/parent';
import { sumOutstanding } from '@/lib/billing/outstanding';
import { formatAmount } from '@/lib/school/money';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { SPOTS } from '@/lib/illustrations';

/** Side of the picture shown when nothing is left to pay, in points. */
const ALL_PAID_PICTURE_SIDE = 72;

/** What a family has paid and still has to pay, for all its children. */
export default function ParentPaymentsScreen() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMyInvoices();
  const refreshControl = useRefreshControl(refetch);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      tabIndex={0}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {isLoading ? (
        <PaymentsSkeleton />
      ) : !data ? (
        <ErrorState message={t('payments.notLoaded')} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          picture={SPOTS['aucune-facture']}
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

/** Nothing is left to pay: said before the list of what was paid. */
function AllPaid() {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="summary"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        marginBottom: 12,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.white,
      }}
    >
      <Image
        source={SPOTS['tout-est-regle']}
        resizeMode="contain"
        accessible={false}
        style={{ width: ALL_PAID_PICTURE_SIDE, height: ALL_PAID_PICTURE_SIDE }}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontFamily: fonts.bodyBold, color: colors.ink[900] }}>
          {t('payments.allPaid')}
        </Text>
        <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>
          {t('payments.allPaidText')}
        </Text>
      </View>
    </View>
  );
}

function FamilyAccount({ invoices }: { invoices: Invoice[] }) {
  const { t } = useTranslation();
  const due = sumOutstanding(invoices);
  return (
    <>
      {due > 0 ? (
        <Balance due={due} late={sumOutstanding(invoices.filter(({ isOverdue }) => isOverdue))} />
      ) : (
        <AllPaid />
      )}
      {invoices.map((invoice) => (
        <FamilyInvoice key={invoice.id} invoice={invoice} />
      ))}
      {due > 0 ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], textAlign: 'center', marginTop: 8 }}>
          {t('payments.payAtSchool')}
        </Text>
      ) : null}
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
