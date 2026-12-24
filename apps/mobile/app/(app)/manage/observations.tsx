import { View } from 'react-native';

import { ObservationForm } from '@/components/school-life/observation-form';
import { StaffObservations } from '@/components/school-life/staff-observations';
import { FormScreen } from '@/components/ui/form-screen';
import { canWriteObservation } from '@/lib/api/observations';
import { useAuthStore } from '@/lib/auth/store';

/** Observations : saisie rapide par les enseignants et la direction, puis celles déjà écrites. */
export default function ManageObservationsScreen() {
  const role = useAuthStore((s) => s.user?.role);
  return (
    <FormScreen contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      {canWriteObservation(role) ? (
        <View style={{ marginBottom: 24 }}>
          <ObservationForm />
        </View>
      ) : null}
      <StaffObservations />
    </FormScreen>
  );
}
