import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Fab, colors, radius } from '@klasso/ui-mobile';
import { HealthRecordSheet } from '@/components/health/health-record-sheet';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import { MEALS_KEY } from '@/lib/api/canteen';
import {
  HEALTH_RECORDS_KEY,
  deleteHealthRecord,
  useHealthRecords,
  type HealthRecord,
} from '@/lib/api/health';

export default function ManageHealthScreen() {
  const list = useHealthRecords();
  const [isAdding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<HealthRecord | null>(null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <SearchableList
        list={list}
        counted={['dossier', 'dossiers']}
        searchLabel="Rechercher un élève"
        empty={{
          icon: 'medkit-outline',
          title: 'Aucun dossier',
          description: 'Ajoutez un dossier santé avec +.',
        }}
        loadError="Impossible de charger la santé."
        renderItem={(record) => (
          <RecordCard record={record} onRemove={() => setRemoving(record)} />
        )}
      >
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>
          Données sensibles (RGPD) : chaque ajout, modification ou suppression est enregistré.
        </Text>
      </SearchableList>

      <Fab label="Nouveau dossier" extended onPress={() => setAdding(true)} />
      {isAdding ? <HealthRecordSheet onClose={() => setAdding(false)} /> : null}
      {removing ? (
        <DeleteDialog
          title={`Supprimer le dossier de ${removing.studentName} ?`}
          consequence="Ses allergies, ses traitements et ses contacts d'urgence ne seront plus visibles, ni pour l'infirmerie ni pour la cantine. Il faudra les saisir de nouveau pour les retrouver."
          remove={() => deleteHealthRecord(removing.id)}
          refresh={[HEALTH_RECORDS_KEY, MEALS_KEY]}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </View>
  );
}

function RecordCard({ record, onRemove }: { record: HealthRecord; onRemove: () => void }) {
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View
        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
          {record.studentName}
        </Text>
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`Supprimer le dossier de ${record.studentName}`}
          hitSlop={8}
        >
          <Text style={{ color: colors.status.danger500, fontWeight: '600', fontSize: 13 }}>
            Suppr.
          </Text>
        </Pressable>
      </View>
      {record.bloodType ? (
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>
          Groupe : {record.bloodType}
        </Text>
      ) : null}
      {record.allergies ? (
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 2 }}>
          Allergies : {record.allergies}
        </Text>
      ) : null}
      {record.emergencyContactPhone ? (
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
          Urgence : {record.emergencyContactName ?? ''} {record.emergencyContactPhone}
        </Text>
      ) : null}
    </View>
  );
}
