import { useState } from 'react';
import { View } from 'react-native';

import { EmptyState, colors } from '@klasso/ui-mobile';
import { Agenda } from '@/components/appointments/agenda';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import type { Period } from '@/lib/api/appointments';
import { useAuthStore } from '@/lib/auth/store';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'upcoming', label: 'À venir' },
  { value: 'past', label: 'Passés' },
];

/** The appointments of the school for the direction and the staff, their own for a teacher. */
export default function ManageAppointmentsScreen() {
  const isParent = useAuthStore((s) => s.user?.role === 'PARENT');
  const [period, setPeriod] = useState<Period>('upcoming');

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      {isParent ? (
        <EmptyState
          icon="lock-closed-outline"
          title="Accès réservé"
          description="Cette page est réservée à l'équipe de l'établissement."
        />
      ) : (
        <>
          <View style={{ margin: 16, marginBottom: 0 }}>
            <SegmentedTabs tabs={PERIODS} value={period} onChange={setPeriod} />
          </View>
          <Agenda key={period} period={period} />
        </>
      )}
    </View>
  );
}
