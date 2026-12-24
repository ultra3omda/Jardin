import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, ErrorState } from '@klasso/ui-mobile';
import { CardSkeleton } from '@/components/ui/card-skeleton';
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
  const { t } = useTranslation();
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
    return <ErrorState message={t('activities.notLoaded')} onRetry={() => void list.refetch()} />;
  }
  if (list.data.items.length === 0) {
    return (
      <EmptyState
        icon="color-palette-outline"
        title={t('activities.none')}
        description={whenEmpty}
      />
    );
  }
  return (
    <View>
      {list.data.items.map((activity) => (
        <ActivityCard key={activity.id} activity={activity} actions={actionsOf?.(activity)} />
      ))}
      <NextPage label={t('activities.next')} list={list} />
    </View>
  );
}
