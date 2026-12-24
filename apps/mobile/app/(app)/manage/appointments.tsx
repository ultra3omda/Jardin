import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { Agenda } from '@/components/appointments/agenda';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { Reserved } from '@/components/ui/reserved';
import type { Period } from '@/lib/api/appointments';
import { useAuthStore } from '@/lib/auth/store';

const PERIODS: readonly Period[] = ['upcoming', 'past'];

/** The appointments of the school for the direction and the staff, their own for a teacher. */
export default function ManageAppointmentsScreen() {
  const { t } = useTranslation();
  const isParent = useAuthStore((s) => s.user?.role === 'PARENT');
  const [period, setPeriod] = useState<Period>('upcoming');

  if (isParent) return <Reserved text={t('appointments.onlyTeam')} />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <View style={{ margin: 16, marginBottom: 0 }}>
        <SegmentedTabs
          tabs={PERIODS.map((value) => ({ value, label: t(`appointments.periods.${value}`) }))}
          value={period}
          onChange={setPeriod}
        />
      </View>
      <Agenda key={period} period={period} />
    </View>
  );
}
