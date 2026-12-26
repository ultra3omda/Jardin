import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, Fab, colors, fonts } from '@klasso/ui-mobile';
import { OrganizationCard } from '@/components/commercial/organization-card';
import { CardSkeleton } from '@/components/ui/card-skeleton';
import { useOrganizations } from '@/lib/api/commercial';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { SPOTS } from '@/lib/illustrations';

/** The schools that a sales agent has registered. */
export default function CommercialOrgsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const organizations = useOrganizations();
  const refreshControl = useRefreshControl(organizations.refetch);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <FlatList
        data={organizations.data}
        keyExtractor={({ id }) => id}
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 96 }}
        refreshControl={refreshControl}
        ListHeaderComponent={<ListHeader />}
        ListEmptyComponent={<NothingToList organizations={organizations} />}
        renderItem={({ item }) => <OrganizationCard organization={item} />}
      />
      <Fab label={t('sales.new')} extended onPress={() => router.push('/(app)/commercial/new')} />
    </View>
  );
}

function ListHeader() {
  const { t } = useTranslation();
  return (
    <View style={{ marginBottom: 16, gap: 4 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 24, fontFamily: fonts.displayBold, color: colors.ink[900] }}
      >
        {t('sales.title')}
      </Text>
      <Text style={{ fontSize: 13, fontFamily: fonts.body, color: colors.ink[500] }}>
        {t('sales.intro')}
      </Text>
    </View>
  );
}

function NothingToList({ organizations }: { organizations: ReturnType<typeof useOrganizations> }) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = organizations;
  if (isLoading) {
    return (
      <View style={{ gap: 10 }}>
        <CardSkeleton height={116} />
        <CardSkeleton height={116} />
      </View>
    );
  }
  if (!data) return <ErrorState message={t('sales.notLoaded')} onRetry={() => void refetch()} />;
  return (
    <EmptyState
      picture={SPOTS['premiere-ecole']}
      title={t('sales.none')}
      description={t('sales.noneText')}
    />
  );
}
