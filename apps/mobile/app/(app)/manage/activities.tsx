import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Fab, colors } from '@klasso/ui-mobile';
import { StaffActivities } from '@/components/school-life/staff-activities';

export default function ManageActivitiesScreen() {
  const { t } = useTranslation();
  const [isWriting, setWriting] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 }}>
        <StaffActivities isWriting={isWriting} onWritten={() => setWriting(false)} />
      </ScrollView>
      <Fab label={t('activities.new')} extended onPress={() => setWriting(true)} />
    </View>
  );
}
