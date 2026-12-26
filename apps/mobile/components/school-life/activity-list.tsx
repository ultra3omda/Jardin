import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, useDelayedFlag } from '@klasso/ui-mobile';
import { NextPage } from '@/components/ui/next-page';
import { useActivities, type Activity } from '@/lib/api/activities';
import { ActivityCard } from './activity-card';

interface ActivityListProps {
  /** What to do, or to expect, when there is none yet. */
  whenEmpty: string;
  actionsOf?: (activity: Activity) => ReactNode;
}

const PLACEHOLDERS = [0, 1, 2];
/** A card without its picture: a tag, a title, two lines. */
const PLACEHOLDER_HEIGHT = 132;

/** The activities the caller may see, with their reports: one request a page. */
export function ActivityList({ whenEmpty, actionsOf }: ActivityListProps) {
  const { t } = useTranslation();
  const list = useActivities();
  const isLong = useDelayedFlag(list.isLoading);

  if (list.isLoading) return isLong ? <Coming /> : null;
  if (!list.data) {
    return <ErrorState message={t('activities.notLoaded')} onRetry={() => void list.refetch()} />;
  }
  if (list.data.items.length === 0) {
    // No picture is drawn for this page: it keeps its icon (ADR 0019).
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

/** The place of the cards that are coming, at their shape. */
function Coming() {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16 }}
    >
      {PLACEHOLDERS.map((placeholder) => (
        <Skeleton key={placeholder} shape="block" height={PLACEHOLDER_HEIGHT} />
      ))}
    </View>
  );
}
