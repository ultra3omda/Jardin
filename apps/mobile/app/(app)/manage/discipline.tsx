import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Fab, colors } from '@klasso/ui-mobile';
import { IncidentList } from '@/components/school-life/incident-list';
import { IncidentSheet } from '@/components/school-life/incident-sheet';
import { useAuthStore } from '@/lib/auth/store';

/** Discipline : l'équipe signale, la direction résout et supprime. */
export default function ManageDisciplineScreen() {
  const { t } = useTranslation();
  const isDirection = useAuthStore((s) => s.user?.role) === 'SCHOOL_ADMIN';
  const [isReporting, setReporting] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 }}>
        <IncidentList canChange={isDirection} />
      </ScrollView>
      <Fab label={t('discipline.report')} extended onPress={() => setReporting(true)} />
      {isReporting ? <IncidentSheet onClose={() => setReporting(false)} /> : null}
    </View>
  );
}
