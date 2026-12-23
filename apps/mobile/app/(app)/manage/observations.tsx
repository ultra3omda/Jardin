import { ScrollView, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { ObservationForm } from '@/components/school-life/observation-form';
import { StaffObservations } from '@/components/school-life/staff-observations';
import { canWriteObservation } from '@/lib/api/observations';
import { useAuthStore } from '@/lib/auth/store';

/** Observations : saisie rapide par les enseignants et la direction, puis celles déjà écrites. */
export default function ManageObservationsScreen() {
  const role = useAuthStore((s) => s.user?.role);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
      keyboardShouldPersistTaps="handled"
    >
      {canWriteObservation(role) ? (
        <View style={{ marginBottom: 24 }}>
          <ObservationForm />
        </View>
      ) : null}
      <StaffObservations />
    </ScrollView>
  );
}
