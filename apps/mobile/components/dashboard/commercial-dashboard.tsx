import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ErrorState } from '@klasso/ui-mobile';
import {
  summarizePipeline,
  useOrganizations,
  type OrganizationSummary,
} from '@/lib/api/commercial';
import { currentIntlLocale } from '@/lib/i18n';
import { FIGURE_GRID } from './figure-grid';
import { FiguresWaiting } from './figures-waiting';
import { PlainFigure } from './plain-figure';
import { WayIn } from './way-in';

/** The figures of a sales agent: their schools, those to open, those open, the contracts. */
const FIGURES = 4;

/** What a sales agent reads first: where the schools that they registered stand. */
export function CommercialDashboard() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useOrganizations();
  if (isLoading) return <FiguresWaiting halves={FIGURES} />;
  return (
    <>
      {data ? (
        <Pipeline organizations={data} />
      ) : (
        <ErrorState message={t('sales.notLoaded')} onRetry={() => void refetch()} />
      )}
      {/* The ways to the schools do not depend on the figures. */}
      <WayIn
        icon="building"
        title={t('sales.title')}
        detail={t('sales.intro')}
        route="/(app)/commercial"
      />
      <View style={{ marginTop: 16 }}>
        <Button
          label={t('sales.new')}
          // The list stands behind the form: without it, the tab of the schools would show the form.
          onPress={() => router.push('/(app)/commercial/new', { withAnchor: true })}
        />
      </View>
    </>
  );
}

function Pipeline({ organizations }: { organizations: OrganizationSummary[] }) {
  const { t } = useTranslation();
  const { total, pending, active, contracts } = summarizePipeline(organizations);
  const counted = (count: number) => count.toLocaleString(currentIntlLocale());
  return (
    <View style={FIGURE_GRID}>
      <PlainFigure label={t('sales.title')} value={counted(total)} />
      <PlainFigure label={t('home.sales.notOpenYet')} value={counted(pending)} />
      <PlainFigure label={t('home.sales.open')} value={counted(active)} />
      <PlainFigure label={t('sales.contracts')} value={counted(contracts)} />
    </View>
  );
}
