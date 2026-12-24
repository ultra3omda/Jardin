import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, ErrorState, colors } from '@klasso/ui-mobile';
import {
  summarizePipeline,
  useOrganizations,
  type OrganizationSummary,
} from '@/lib/api/commercial';
import { currentIntlLocale } from '@/lib/i18n';
import { FIGURE_GRID } from './figure-grid';
import { PlainFigure } from './plain-figure';
import { WayIn } from './way-in';

/** What a sales agent reads first: where the schools that they registered stand. */
export function CommercialDashboard() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useOrganizations();
  if (isLoading) {
    return (
      <ActivityIndicator
        accessibilityLabel={t('common.loading')}
        color={colors.ambre[500]}
        style={{ marginVertical: 48 }}
      />
    );
  }
  return (
    <>
      {data ? (
        <Pipeline organizations={data} />
      ) : (
        <ErrorState message={t('sales.notLoaded')} onRetry={() => void refetch()} />
      )}
      {/* The ways to the schools do not depend on the figures. */}
      <WayIn
        icon="business-outline"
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
      <PlainFigure
        label={t('sales.title')}
        value={counted(total)}
        variant="blue"
        icon="business-outline"
      />
      <PlainFigure
        label={t('home.sales.notOpenYet')}
        value={counted(pending)}
        variant="amber"
        icon="hourglass-outline"
      />
      <PlainFigure
        label={t('home.sales.open')}
        value={counted(active)}
        variant="green"
        icon="checkmark-circle-outline"
      />
      <PlainFigure
        label={t('sales.contracts')}
        value={counted(contracts)}
        variant="purple"
        icon="document-text-outline"
      />
    </View>
  );
}
