import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { ActivityList } from '@/components/school-life/activity-list';

/** G5 — Cahier d'activités (parent, lecture seule). */
export default function ParentActivitiesScreen() {
  const { t } = useTranslation();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <ActivityList whenEmpty={t('activities.noneForParents')} />
    </ScrollView>
  );
}
