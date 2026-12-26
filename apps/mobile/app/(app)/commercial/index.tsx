import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, Fab, Skeleton, semantic, useDelayedFlag } from '@klasso/ui-mobile';
import { OrganizationCard } from '@/components/commercial/organization-card';
import { SectionHeading } from '@/components/ui/section-heading';
import { useOrganizations } from '@/lib/api/commercial';
import { SPOTS } from '@/lib/illustrations';
import { useRefreshControl } from '@/lib/use-refresh-control';

const registerOne = () => router.push('/(app)/commercial/new');

/** The schools that a sales agent has registered. */
export default function CommercialOrgsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const organizations = useOrganizations();
  const refreshControl = useRefreshControl(organizations.refetch);
  // An empty list offers to fill it itself: one filled button on the screen, never two.
  const isEmpty = organizations.data?.length === 0;

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <FlatList
        data={organizations.data}
        keyExtractor={({ id }) => id}
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 96 }}
        refreshControl={refreshControl}
        ListHeaderComponent={
          <SectionHeading
            section="commercial"
            title={t('sales.title')}
            subtitle={t('sales.intro')}
          />
        }
        ListEmptyComponent={<NothingToList organizations={organizations} />}
        renderItem={({ item }) => <OrganizationCard organization={item} />}
      />
      {isEmpty ? null : <Fab label={t('sales.new')} extended onPress={registerOne} />}
    </View>
  );
}

function NothingToList({ organizations }: { organizations: ReturnType<typeof useOrganizations> }) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = organizations;
  if (isLoading) return <CardPlaceholders />;
  if (!data) return <ErrorState message={t('sales.notLoaded')} onRetry={() => void refetch()} />;
  return (
    <EmptyState
      picture={SPOTS['premiere-ecole']}
      title={t('sales.none')}
      description={t('sales.noneText')}
      actionLabel={t('sales.new')}
      onAction={registerOne}
    />
  );
}

const CARD_HEIGHT = 132;

/** Nothing for a short wait, then the shape of the cards (MASTER.md § 8). */
function CardPlaceholders() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16 }}
    >
      {[0, 1, 2].map((placeholder) => (
        <Skeleton key={placeholder} height={CARD_HEIGHT} shape="block" />
      ))}
    </View>
  );
}
