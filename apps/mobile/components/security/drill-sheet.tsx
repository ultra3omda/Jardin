import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { localDateTimeToIso } from '@ecole-saas/shared';
import { Button, FormField, FormSheet, Picker, colors } from '@klasso/ui-mobile';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import {
  DRILL_TYPE_OPTIONS,
  SAFETY_DRILLS_KEY,
  createSafetyDrill,
  type DrillType,
} from '@/lib/api/security';
import { MomentFields, momentErrors, nowIn } from './moment-fields';

/** Records a safety drill. Shown while the form is open: it starts on that moment. */
export function DrillSheet({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const timeZone = useSchoolTimeZone();
  const [type, setType] = useState<DrillType>('FIRE');
  const [when, setWhen] = useState(() => nowIn(timeZone));
  const [durationMin, setDurationMin] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const creation = useMutation({
    mutationFn: () =>
      createSafetyDrill({
        type,
        conductedAt: localDateTimeToIso(`${when.day}T${when.time}`, timeZone),
        durationMin: durationMin ? parseInt(durationMin, 10) : undefined,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SAFETY_DRILLS_KEY });
      onClose();
    },
  });

  function submit() {
    const found = momentErrors(when);
    setErrors(found);
    if (Object.keys(found).length === 0) creation.mutate();
  }

  return (
    <FormSheet
      visible
      title="Nouvel exercice"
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
      <Picker
        label="Type"
        required
        value={type}
        onChange={(value) => setType(value as DrillType)}
        options={DRILL_TYPE_OPTIONS}
      />
      <MomentFields value={when} onChange={setWhen} errors={errors} />
      <FormField
        label="Durée (min)"
        value={durationMin}
        onChangeText={(text) => setDurationMin(text.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder="Optionnel"
      />
      <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Optionnel" />
      {creation.error ? (
        <Text style={{ fontSize: 13, color: colors.status.danger500 }}>
          Erreur : {creation.error.message}
        </Text>
      ) : null}
    </FormSheet>
  );
}
