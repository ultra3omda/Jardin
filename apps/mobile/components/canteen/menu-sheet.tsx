import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { Button, FormField, FormSheet, colors } from '@klasso/ui-mobile';
import { MEALS_KEY, MENUS_KEY, createCanteenMenu } from '@/lib/api/canteen';
import { isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';

/** Writes what the canteen serves on a day. */
export function MenuSheet({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const timeZone = useSchoolTimeZone();
  const [date, setDate] = useState(() => isoDateIn(timeZone));
  const [starter, setStarter] = useState('');
  const [main, setMain] = useState('');
  const [dessert, setDessert] = useState('');
  const [dateError, setDateError] = useState<string>();

  const creation = useMutation({
    mutationFn: () => createCanteenMenu({ date, starter, main, dessert }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MENUS_KEY });
      void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
      onClose();
    },
  });

  function submit() {
    const isDay = isCalendarDay(date);
    setDateError(isDay ? undefined : 'Format AAAA-MM-JJ');
    if (isDay) creation.mutate();
  }

  return (
    <FormSheet
      visible
      title="Nouveau menu"
      onClose={onClose}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button label="Annuler" variant="secondary" onPress={onClose} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Créer" onPress={submit} loading={creation.isPending} />
          </View>
        </View>
      }
    >
      <FormField
        label="Date"
        required
        value={date}
        onChangeText={setDate}
        error={dateError}
        placeholder="AAAA-MM-JJ"
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      <FormField label="Entrée" value={starter} onChangeText={setStarter} placeholder="Salade…" />
      <FormField label="Plat" value={main} onChangeText={setMain} placeholder="Poulet rôti…" />
      <FormField
        label="Dessert"
        value={dessert}
        onChangeText={setDessert}
        placeholder="Fruit de saison…"
      />
      {creation.error ? (
        <Text style={{ fontSize: 13, color: colors.status.danger500 }}>
          Erreur : {creation.error.message}
        </Text>
      ) : null}
    </FormSheet>
  );
}
