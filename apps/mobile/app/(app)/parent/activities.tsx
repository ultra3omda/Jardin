import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { semantic } from '@klasso/ui-mobile';
import { ActivityList } from '@/components/school-life/activity-list';
import { ACTIVITIES_KEY } from '@/lib/api/activities';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** G5 — Cahier d'activités (parent, lecture seule). */
export default function ParentActivitiesScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const refreshControl = useRefreshControl(() =>
    queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY }),
  );
  return (
    <ScrollView
      refreshControl={refreshControl}
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <ActivityList whenEmpty={t('activities.noneForParents')} />
    </ScrollView>
  );
}
