import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { Card, ErrorState, colors } from '@klasso/ui-mobile';
import { ADMIN_OVERVIEW_KEY, getPlatformOverview, type PlatformOverview } from '@/lib/api/admin';
import { currentIntlLocale } from '@/lib/i18n';
import { formatAmount } from '@/lib/school/money';
import { FIGURE_GRID } from './figure-grid';
import { PlainFigure } from './plain-figure';

/** How many schools and people use Klasso, and what they bring in. */
export function PlatformFigures() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ADMIN_OVERVIEW_KEY,
    queryFn: getPlatformOverview,
  });
  if (isLoading) {
    return (
      <ActivityIndicator
        accessibilityLabel={t('common.loading')}
        color={colors.ambre[500]}
        style={{ marginVertical: 32 }}
      />
    );
  }
  if (!data) {
    return <ErrorState message={t('home.platform.notLoaded')} onRetry={() => void refetch()} />;
  }
  return (
    <>
      <Figures overview={data} />
      {data.pendingDemoRequests > 0 ? <WaitingDemos count={data.pendingDemoRequests} /> : null}
    </>
  );
}

function Figures({ overview }: { overview: PlatformOverview }) {
  const { t } = useTranslation();
  const { tenants, users, students, activeSubscriptions, mrr, arr, currency } = overview;
  const counted = (count: number) => count.toLocaleString(currentIntlLocale());
  return (
    <View style={FIGURE_GRID}>
      <PlainFigure
        label={t('home.platform.schools')}
        value={counted(tenants)}
        variant="blue"
        icon="business-outline"
      />
      <PlainFigure
        label={t('home.platform.users')}
        value={counted(users)}
        variant="purple"
        icon="people-outline"
      />
      <PlainFigure
        label={t('home.figures.pupils')}
        value={counted(students)}
        variant="pink"
        icon="school-outline"
      />
      <PlainFigure
        label={t('home.platform.subscriptions')}
        value={counted(activeSubscriptions)}
        variant="green"
        icon="card-outline"
      />
      <PlainFigure
        label={t('home.platform.monthlyRevenue')}
        value={formatAmount(Number(mrr), currency)}
        variant="amber"
        icon="trending-up-outline"
        isWide
      />
      <PlainFigure
        label={t('home.platform.yearlyRevenue')}
        value={formatAmount(Number(arr), currency)}
        variant="orange"
        icon="cash-outline"
        isWide
      />
    </View>
  );
}

function WaitingDemos({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <Card style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Ionicons name="mail-unread-outline" size={18} color={colors.ambre[500]} />
      <Text style={{ flex: 1, fontSize: 13, color: colors.ink[700] }}>
        {t('home.platform.demoRequests', { count })}
      </Text>
    </Card>
  );
}
