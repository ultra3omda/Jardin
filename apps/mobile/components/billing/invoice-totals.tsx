import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Skeleton, Text, semantic, statusColors } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import type { useBillingStats } from '@/lib/api/billing';
import { formatAmount } from '@/lib/school/money';

/** Two lines of two figures, where the band will be. */
const BAND_HEIGHT = 136;
const DOT = 8;

/** What the school has billed, and what became of it. Never zeros for what did not load. */
export function InvoiceTotals({ stats }: { stats: ReturnType<typeof useBillingStats> }) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = stats;
  if (isLoading) {
    return (
      <View accessibilityRole="progressbar" accessibilityLabel={t('common.loading')}>
        <Skeleton height={BAND_HEIGHT} shape="block" />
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
    // One band for the four figures, parted by hairlines: those of the edge are cut off.
    <View
      style={{
        borderWidth: 1,
        borderColor: semantic.hairline,
        borderRadius: RADIUS_PX.container,
        backgroundColor: semantic.card,
        overflow: 'hidden',
      }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -1, marginStart: -1 }}>
        <Total label={t('finance.billed')} amount={data.totalBilled} />
        <Total label={t('finance.received')} amount={data.totalPaid} endsTheLine />
        <Total label={t('finance.awaited')} amount={data.totalPending} />
        <Total label={t('finance.late')} amount={data.totalOverdue} endsTheLine needsAction />
      </View>
    </View>
  );
}

interface TotalProps {
  label: string;
  amount: number;
  /** What is late calls for something to be done: a dot says so beside its word, while any is. */
  needsAction?: boolean;
  /** The second of a line takes the room that is left, so the first ones stand one under the other. */
  endsTheLine?: boolean;
}

/** Next to it, the share of the first of a line is nothing; alone on a line, it still fills it. */
const ALL_THAT_IS_LEFT = 1000;

/** A figure of the band, in ink whatever it counts: only the dot of what is late has a colour. */
function Total({ label, amount, needsAction = false, endsTheLine = false }: TotalProps) {
  return (
    <View
      style={{
        // Two on a line, or one when an amount needs more: it is never cut in two.
        minWidth: '47.5%',
        flexGrow: endsTheLine ? ALL_THAT_IS_LEFT : 1,
        borderTopWidth: 1,
        borderStartWidth: 1,
        borderColor: semantic.hairline,
        padding: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {needsAction && amount > 0 ? (
          <View
            style={{
              width: DOT,
              height: DOT,
              borderRadius: DOT / 2,
              backgroundColor: statusColors.negative.dot,
            }}
          />
        ) : null}
        <Text variant="hint" tone="muted" style={{ flexShrink: 1 }}>
          {label}
        </Text>
      </View>
      <Text variant="cardTitle" style={{ marginTop: 4 }}>
        {formatAmount(amount)}
      </Text>
    </View>
  );
}
