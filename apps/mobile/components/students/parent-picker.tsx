import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@klasso/ui-mobile';
import { useDirectory } from '@/lib/api/staff';
import { AddParentSheet } from './add-parent-sheet';
import { RemotePicker } from './remote-picker';

interface ParentPickerProps {
  /** Email of the chosen parent account: what the API links a new pupil with. */
  value: string;
  onChange: (email: string) => void;
  error?: string;
}

/** Chooses the parent account of a new pupil, or creates it on the spot. */
export function ParentPicker({ value, onChange, error }: ParentPickerProps) {
  const parents = useDirectory('parents');
  const [isAdding, setIsAdding] = useState(false);
  const options = useMemo(
    () =>
      (parents.data?.items ?? []).map((parent) => ({
        value: parent.email,
        label: `${parent.firstName} ${parent.lastName}`,
        hint: parent.email,
      })),
    [parents.data],
  );

  return (
    <>
      <RemotePicker
        label="Parent / tuteur"
        required
        value={value}
        onChange={onChange}
        error={error}
        source={parents}
        options={options}
        placeholder="Rechercher un parent…"
        emptyPlaceholder="Aucun parent"
        emptyText="Aucun parent ne correspond."
        loadError="Impossible de charger les parents."
      />
      <View style={{ marginTop: -6, marginBottom: 14 }}>
        <Button
          label="+ Créer un nouveau parent"
          variant="secondary"
          onPress={() => setIsAdding(true)}
        />
      </View>
      <AddParentSheet visible={isAdding} onClose={() => setIsAdding(false)} onCreated={onChange} />
    </>
  );
}
