import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Fab, semantic } from '@klasso/ui-mobile';
import { StaffActivities } from '@/components/school-life/staff-activities';
import { ACTIVITIES_KEY } from '@/lib/api/activities';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Room for the button that floats over the end of the list. */
const UNDER_THE_BUTTON = 96;

/** The activities of the school, for those who record them. */
export default function ManageActivitiesScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [isWriting, setWriting] = useState(false);
  const refreshControl = useRefreshControl(() =>
    queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY }),
  );
  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{ padding: 16, paddingBottom: UNDER_THE_BUTTON }}
      >
        <StaffActivities isWriting={isWriting} onWritten={() => setWriting(false)} />
      </ScrollView>
      <Fab label={t('activities.new')} extended onPress={() => setWriting(true)} />
    </View>
  );
}
