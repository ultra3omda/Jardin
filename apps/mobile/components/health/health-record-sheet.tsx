import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, FormField, FormSheet, colors } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import { MEALS_KEY } from '@/lib/api/canteen';
import { HEALTH_RECORDS_KEY, createHealthRecord } from '@/lib/api/health';

const NOTHING = {
  studentId: '',
  bloodType: '',
  allergies: '',
  medications: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
};

/** Writes the health record of a pupil who has none. */
export function HealthRecordSheet({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [record, setRecord] = useState(NOTHING);
  const [isPupilMissing, setPupilMissing] = useState(false);

  const creation = useMutation({
    mutationFn: () => createHealthRecord(record),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HEALTH_RECORDS_KEY });
      void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
      onClose();
    },
  });

  function submit() {
    setPupilMissing(!record.studentId);
    if (record.studentId) creation.mutate();
  }

  const field = (name: keyof typeof NOTHING) => ({
    value: record[name],
    onChangeText: (text: string) => setRecord((before) => ({ ...before, [name]: text })),
  });

  return (
    <FormSheet
      visible
      title="Dossier santé"
      onClose={onClose}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button label="Annuler" variant="secondary" onPress={onClose} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Enregistrer" onPress={submit} loading={creation.isPending} />
          </View>
        </View>
      }
    >
      <StudentPicker
        required
        value={record.studentId}
        onChange={field('studentId').onChangeText}
        error={isPupilMissing && !record.studentId ? 'Élève requis' : undefined}
      />
      <FormField label="Groupe sanguin" {...field('bloodType')} placeholder="O+" />
      <FormField label="Allergies" {...field('allergies')} multiline />
      <FormField label="Traitements" {...field('medications')} multiline />
      <FormField label="Contact d'urgence" {...field('emergencyContactName')} />
      <FormField
        label="Téléphone d'urgence"
        {...field('emergencyContactPhone')}
        keyboardType="phone-pad"
      />
      {creation.error ? (
        <Text style={{ fontSize: 13, color: colors.status.danger500 }}>
          Erreur : {creation.error.message}
        </Text>
      ) : null}
    </FormSheet>
  );
}
