import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';

import { ObservationForm } from '@/components/school-life/observation-form';
import { StaffObservations } from '@/components/school-life/staff-observations';
import { FormScreen } from '@/components/ui/form-screen';
import { OBSERVATIONS_KEY, canWriteObservation } from '@/lib/api/observations';
import { useAuthStore } from '@/lib/auth/store';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Observations : saisie rapide par les enseignants et la direction, puis celles déjà écrites. */
export default function ManageObservationsScreen() {
  const role = useAuthStore((s) => s.user?.role);
  const queryClient = useQueryClient();
  // What is being typed stays: only the list is read again.
  const refreshControl = useRefreshControl(() =>
    queryClient.invalidateQueries({ queryKey: OBSERVATIONS_KEY }),
  );
  return (
    <FormScreen
      refreshControl={refreshControl}
      contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
    >
      {canWriteObservation(role) ? (
        <View style={{ marginBottom: 32 }}>
          <ObservationForm />
        </View>
      ) : null}
      <StaffObservations />
    </FormScreen>
  );
}
