import type { ReactNode } from 'react';
import { View } from 'react-native';

import { CardSkeleton } from '@/components/ui/card-skeleton';
import { EmptyView } from '@/components/ui/empty-view';
import { ErrorView } from '@/components/ui/error-view';
import { NextPage } from '@/components/ui/next-page';
import { useActivities, type Activity } from '@/lib/api/activities';
import { ActivityCard } from './activity-card';

interface ActivityListProps {
  /** What to do, or to expect, when there is none yet. */
  whenEmpty: string;
  actionsOf?: (activity: Activity) => ReactNode;
}

/** The activities the caller may see, with their reports: one request a page. */
export function ActivityList({ whenEmpty, actionsOf }: ActivityListProps) {
  const list = useActivities();

  if (list.isLoading) {
    return (
      <View style={{ gap: 10 }}>
        <CardSkeleton height={100} />
        <CardSkeleton height={100} />
      </View>
    );
  }
  if (!list.data) {
    return (
      <ErrorView
        message="Impossible de charger les activités."
        onRetry={() => void list.refetch()}
      />
    );
  }
  if (list.data.items.length === 0) {
    return <EmptyView icon="🎨" title="Aucune activité" subtitle={whenEmpty} />;
  }
  return (
    <View>
      {list.data.items.map((activity) => (
        <ActivityCard key={activity.id} activity={activity} actions={actionsOf?.(activity)} />
      ))}
      <NextPage label="Voir les activités suivantes" list={list} />
    </View>
  );
}
