import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ErrorState, Notice } from '@klasso/ui-mobile';
import { ADMIN_OVERVIEW_KEY, getPlatformOverview, type PlatformOverview } from '@/lib/api/admin';
import { currentIntlLocale } from '@/lib/i18n';
import { formatAmount } from '@/lib/school/money';
import { FIGURE_GRID } from './figure-grid';
import { FiguresWaiting } from './figures-waiting';
import { PlainFigure } from './plain-figure';

/** Four counts, two on a line; then two amounts, each on its own. */
const COUNTS = 4;
const AMOUNTS = 2;

/** What waits for the team, then how many schools and people use Klasso and what they bring in. */
export function PlatformFigures() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ADMIN_OVERVIEW_KEY,
    queryFn: getPlatformOverview,
  });
  if (isLoading) return <FiguresWaiting halves={COUNTS} wholes={AMOUNTS} />;
  if (!data) {
    return <ErrorState message={t('home.platform.notLoaded')} onRetry={() => void refetch()} />;
  }
  return (
    <>
      {data.pendingDemoRequests > 0 ? <WaitingDemos count={data.pendingDemoRequests} /> : null}
      <Figures overview={data} />
    </>
  );
}

function Figures({ overview }: { overview: PlatformOverview }) {
  const { t } = useTranslation();
  const { tenants, users, students, activeSubscriptions, mrr, arr, currency } = overview;
  const counted = (count: number) => count.toLocaleString(currentIntlLocale());
  return (
    <View style={FIGURE_GRID}>
      <PlainFigure label={t('home.platform.schools')} value={counted(tenants)} />
      <PlainFigure label={t('home.platform.users')} value={counted(users)} />
      <PlainFigure label={t('home.figures.pupils')} value={counted(students)} />
      <PlainFigure label={t('home.platform.subscriptions')} value={counted(activeSubscriptions)} />
      <PlainFigure
        label={t('home.platform.monthlyRevenue')}
        value={formatAmount(mrr, currency)}
        isWide
      />
      <PlainFigure
        label={t('home.platform.yearlyRevenue')}
        value={formatAmount(arr, currency)}
        isWide
      />
    </View>
  );
}

/** Schools that asked to be shown Klasso and wait for an answer: read before the figures. */
function WaitingDemos({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <Notice role="caution" style={{ marginBottom: 16 }}>
      {t('home.platform.demoRequests', { count })}
    </Notice>
  );
}
