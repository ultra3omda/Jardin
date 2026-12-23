import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { Button, FormField, FormSheet, colors } from '@klasso/ui-mobile';
import {
  MEALS_KEY,
  MENUS_KEY,
  createCanteenMenu,
  updateCanteenMenu,
  type CanteenMenu,
} from '@/lib/api/canteen';
import { isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { dayName } from './day-name';
import { DishChoice } from './dish-choice';

/** The longest text the API takes. */
const MAX_COURSE_LENGTH = 200;

const COURSES = [
  { name: 'starter', label: 'Entrée', placeholder: 'Salade…' },
  { name: 'main', label: 'Plat', placeholder: 'Poulet rôti…' },
  { name: 'dessert', label: 'Dessert', placeholder: 'Fruit de saison…' },
  { name: 'vegetarian', label: 'Option végétarienne', placeholder: 'Gratin de légumes…' },
] as const;

interface MenuSheetProps {
  /** The menu to correct, which stays on its day; `null` to write another one. */
  menu: CanteenMenu | null;
  onClose: () => void;
}

/** Writes what the canteen serves on a day. */
export function MenuSheet({ menu, onClose }: MenuSheetProps) {
  const queryClient = useQueryClient();
  const timeZone = useSchoolTimeZone();
  const [date, setDate] = useState(() => isoDateIn(timeZone));
  const [dateError, setDateError] = useState<string>();
  const [dishes, setDishes] = useState(menu?.dishes ?? []);
  const [courses, setCourses] = useState({
    starter: menu?.starter ?? '',
    main: menu?.main ?? '',
    dessert: menu?.dessert ?? '',
    vegetarian: menu?.vegetarian ?? '',
  });

  const saving = useMutation({
    mutationFn: () => {
      const content = { ...courses, dishIds: dishes.map(({ id }) => id) };
      return menu ? updateCanteenMenu(menu.id, content) : createCanteenMenu({ date, ...content });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MENUS_KEY });
      void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
      onClose();
    },
  });

  function submit() {
    const isDay = Boolean(menu) || isCalendarDay(date);
    setDateError(isDay ? undefined : 'Format AAAA-MM-JJ');
    if (isDay) saving.mutate();
  }

  return (
    <FormSheet
      visible
      title={menu ? `Menu du ${dayName(menu.date)}` : 'Nouveau menu'}
      onClose={onClose}
      footer={
        <View style={{ gap: 12 }}>
          {saving.error ? (
            <Text style={{ fontSize: 13, color: colors.status.danger500 }}>
              Erreur : {saving.error.message}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button label="Annuler" variant="secondary" onPress={onClose} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={menu ? 'Enregistrer' : 'Créer'}
                onPress={submit}
                loading={saving.isPending}
              />
            </View>
          </View>
        </View>
      }
    >
      {menu ? null : (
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
      )}
      {COURSES.map(({ name, ...field }) => (
        <FormField
          key={name}
          {...field}
          maxLength={MAX_COURSE_LENGTH}
          value={courses[name]}
          onChangeText={(text) => setCourses((before) => ({ ...before, [name]: text }))}
        />
      ))}
      <DishChoice chosen={dishes} onChange={setDishes} />
    </FormSheet>
  );
}
