import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { ActivityList } from './activity-list';
import { StaffActivities } from './staff-activities';

/** The activities of the school: recorded by the staff, read by the parents. */
export function ActivitiesSection() {
  const role = useAuthStore((s) => s.user?.role);
  const [isWriting, setWriting] = useState(false);

  if (role !== 'TEACHER' && role !== 'SCHOOL_ADMIN') {
    return (
      <ActivityList whenEmpty="Les ateliers et les sorties de vos enfants apparaîtront ici." />
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <Button label="Nouvelle activité" onPress={() => setWriting(true)} />
      <StaffActivities isWriting={isWriting} onWritten={() => setWriting(false)} />
    </View>
  );
}
