import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Fab } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  SAFETY_DRILLS_KEY,
  deleteSafetyDrill,
  useSafetyDrills,
  type SafetyDrill,
} from '@/lib/api/security';
import { listOf } from '@/lib/i18n/punctuation';
import { DrillSheet } from './drill-sheet';
import { useShownMoment } from './moment-fields';
import { RegisterCard } from './register-card';

export function DrillsTab() {
  const { t } = useTranslation();
  const list = useSafetyDrills();
  const shown = useShownMoment();
  const [isAdding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<SafetyDrill | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('security.drillCount', { count })}
        empty={{
          icon: 'alarm-outline',
          title: t('security.noDrill'),
          description: t('security.addDrill'),
        }}
        loadError={t('security.drillsNotLoaded')}
        renderItem={(drill) => <DrillCard drill={drill} onRemove={() => setRemoving(drill)} />}
      />
      <Fab label={t('security.newDrill')} extended onPress={() => setAdding(true)} />
      {isAdding ? <DrillSheet onClose={() => setAdding(false)} /> : null}
      {removing ? (
        <DeleteDialog
          title={t('security.removeDrill', { type: t(`security.drillTypes.${removing.type}`) })}
          consequence={t('security.drillLost', { moment: shown(removing.conductedAt) })}
          remove={() => deleteSafetyDrill(removing.id)}
          refresh={[SAFETY_DRILLS_KEY]}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </View>
  );
}

function DrillCard({ drill, onRemove }: { drill: SafetyDrill; onRemove: () => void }) {
  const { t } = useTranslation();
  const shown = useShownMoment();
  const type = t(`security.drillTypes.${drill.type}`);
  const moment = shown(drill.conductedAt);
  const lasted = drill.durationMin && t('security.minutes', { minutes: drill.durationMin });
  return (
    <RegisterCard
      title={type}
      details={[moment, lasted].filter(Boolean).join(' · ')}
      text={drill.notes}
      about={listOf([type, moment])}
      onRemove={onRemove}
    />
  );
}
