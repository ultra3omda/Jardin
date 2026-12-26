import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { RideCard } from '@/components/transport/ride-card';
import { useChildrenRides, type ChildRides } from '@/lib/api/family-transport';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** The school bus: the line, the stop and the hours of each child of a parent. */
export default function ParentTransportScreen() {
  const { t } = useTranslation();
  const { data, isPending, refetch } = useChildrenRides();
  const refreshControl = useRefreshControl(refetch);
  return (
    <ScrollView
      // Texts alone: in a browser, nothing else would let the keyboard scroll the page.
      tabIndex={0}
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {data ? (
        <Children ridesOfEach={data} />
      ) : isPending ? (
        <View
          style={{ gap: 12 }}
          accessibilityRole="progressbar"
          accessibilityLabel={t('common.loading')}
        >
          {[0, 1].map((i) => (
            <Skeleton key={i} height={160} shape="block" />
          ))}
        </View>
      ) : (
        <ErrorState message={t('transport.notLoaded')} onRetry={() => void refetch()} />
      )}
    </ScrollView>
  );
}

function Children({ ridesOfEach }: { ridesOfEach: ChildRides[] }) {
  const { t } = useTranslation();
  if (ridesOfEach.length === 0) {
    return (
      <EmptyState
        icon="bus-outline"
        title={t('children.none')}
        description={t('children.noneText')}
      />
    );
  }
  return ridesOfEach.map(({ child, rides }) => (
    <Child key={child.id} child={child} rides={rides} />
  ));
}

function Child({ child: { firstName, lastName, className }, rides }: ChildRides) {
  const { t } = useTranslation();
  return (
    <View style={{ marginBottom: 20 }}>
      <Text variant="section" accessibilityRole="header">
        {firstName} {lastName}
      </Text>
      {className ? (
        <Text variant="hint" tone="muted">
          {className}
        </Text>
      ) : null}
      <View style={{ marginTop: 12 }}>
        {rides.map((ride) => (
          <RideCard key={ride.seat.id} ride={ride} />
        ))}
        {rides.length === 0 ? (
          <Text variant="hint" tone="muted">
            {t('transport.family.notRiding', { name: firstName })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
