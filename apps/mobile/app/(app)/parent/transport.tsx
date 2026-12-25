import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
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
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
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
            <Skeleton key={i} height={160} radius={radius.lg} />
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
    <View style={{ marginBottom: 24 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 16, fontWeight: '700', color: colors.ink[900] }}
      >
        {firstName} {lastName}
      </Text>
      {className ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>{className}</Text>
      ) : null}
      <View style={{ marginTop: 10 }}>
        {rides.map((ride) => (
          <RideCard key={ride.seat.id} ride={ride} />
        ))}
        {rides.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.ink[500] }}>
            {t('transport.family.notRiding', { name: firstName })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
