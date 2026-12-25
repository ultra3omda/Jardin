import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import type { useBillingStats } from '@/lib/api/billing';
import { formatAmount } from '@/lib/school/money';

/** What the school has billed, and what became of it. Never zeros for what did not load. */
export function InvoiceTotals({ stats }: { stats: ReturnType<typeof useBillingStats> }) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = stats;
  if (isLoading) {
    return (
      <View accessibilityRole="progressbar" accessibilityLabel={t('common.loading')}>
        <Skeleton height={64} radius={radius.lg} />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={{ gap: 8 }}>
        <Notice tone="error" text={t('finance.figuresNotLoaded')} />
        <Button label={t('common.retry')} variant="secondary" onPress={() => void refetch()} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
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
        // Two on a line, or one when an amount needs more: it is never cut in two.
        minWidth: '47.5%',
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
