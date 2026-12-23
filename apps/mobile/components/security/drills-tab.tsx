import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Fab, colors, radius } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import {
  DRILL_TYPE_LABELS,
  SAFETY_DRILLS_KEY,
  deleteSafetyDrill,
  useSafetyDrills,
  type SafetyDrill,
} from '@/lib/api/security';
import { DrillSheet } from './drill-sheet';
import { useShownMoment } from './moment-fields';

export function DrillsTab() {
  const { t } = useTranslation();
  const list = useSafetyDrills();
  const shown = useShownMoment();
  const [open, setOpen] = useState(false);
  const [toDelete, setToDelete] = useState<SafetyDrill | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('security.drillCount', { count })}
        empty={{ icon: 'alarm-outline', title: 'Aucun exercice', description: 'Enregistrez un exercice avec +.' }}
        loadError="Impossible de charger les exercices."
        renderItem={(drill) => <DrillCard drill={drill} onRemove={() => setToDelete(drill)} />}
      />

      <Fab label="Nouvel exercice" extended onPress={() => setOpen(true)} />

      {open ? <DrillSheet onClose={() => setOpen(false)} /> : null}

      {toDelete ? (
        <DeleteDialog
          title={`Supprimer l'exercice « ${DRILL_TYPE_LABELS[toDelete.type]} » ?`}
          consequence={`L'exercice du ${shown(toDelete.conductedAt)} disparaîtra du registre de sécurité.`}
          remove={() => deleteSafetyDrill(toDelete.id)}
          refresh={[SAFETY_DRILLS_KEY]}
          onClose={() => setToDelete(null)}
        />
      ) : null}
    </View>
  );
}

function DrillCard({ drill, onRemove }: { drill: SafetyDrill; onRemove: () => void }) {
  const shown = useShownMoment();
  const type = DRILL_TYPE_LABELS[drill.type];
  return (
    <View style={{ backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{type}</Text>
        <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Supprimer l'exercice ${type}`} hitSlop={6}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>Suppr.</Text>
        </Pressable>
      </View>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
        {shown(drill.conductedAt)}
        {drill.durationMin ? ` · ${drill.durationMin} min` : ''}
      </Text>
      {drill.notes ? <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>{drill.notes}</Text> : null}
    </View>
  );
}
