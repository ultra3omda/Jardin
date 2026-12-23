import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Fab, colors } from '@klasso/ui-mobile';
import { HealthRecordCard } from '@/components/health/health-record-card';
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
  const { t } = useTranslation();
  const list = useHealthRecords();
  const [isAdding, setAdding] = useState(false);
  const [editing, setEditing] = useState<HealthRecord | null>(null);
  const [removing, setRemoving] = useState<HealthRecord | null>(null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <SearchableList
        list={list}
        counted={(count) => t('health.recordCount', { count })}
        searchLabel="Rechercher un élève"
        empty={{
          icon: 'medkit-outline',
          title: 'Aucun dossier',
          description: 'Ajoutez un dossier santé avec +.',
        }}
        loadError="Impossible de charger la santé."
        renderItem={(record) => (
          <HealthRecordCard
            record={record}
            onEdit={() => setEditing(record)}
            onRemove={() => setRemoving(record)}
          />
        )}
      >
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>
          Données sensibles (RGPD) : chaque ajout, modification ou suppression est enregistré.
        </Text>
      </SearchableList>

      <Fab label="Nouveau dossier" extended onPress={() => setAdding(true)} />
      {isAdding ? <HealthRecordSheet record={null} onClose={() => setAdding(false)} /> : null}
      {editing ? <HealthRecordSheet record={editing} onClose={() => setEditing(null)} /> : null}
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
