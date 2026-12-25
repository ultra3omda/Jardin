import { useQueryClient } from '@tanstack/react-query';
import { ScrollView } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { FreeSlots } from '@/components/appointments/free-slots';
import { MyAppointments, PastAppointments } from '@/components/appointments/my-appointments';
import { APPOINTMENTS_KEY } from '@/lib/api/appointments';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** The appointments of a parent, and how they ask for one. */
export default function ParentAppointmentsScreen() {
  const queryClient = useQueryClient();
  const refreshControl = useRefreshControl(() =>
    queryClient.refetchQueries({ queryKey: APPOINTMENTS_KEY, type: 'active' }),
  );
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 28 }}
      refreshControl={refreshControl}
    >
      <MyAppointments />
      <FreeSlots />
      <PastAppointments />
    </ScrollView>
  );
}
