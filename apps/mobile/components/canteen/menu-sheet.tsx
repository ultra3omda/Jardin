import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { isoDateIn } from '@ecole-saas/shared';
import { FormField, FormSheet } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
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

/** What is typed in the form, and what saving it does. */
function useMenuForm(menu: CanteenMenu | null, onSaved: () => void) {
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
      onSaved();
    },
  });

  function submit() {
    const isDay = Boolean(menu) || isCalendarDay(date);
    setDateError(isDay ? undefined : 'Format AAAA-MM-JJ');
    if (isDay) saving.mutate();
  }

  return { date, setDate, dateError, dishes, setDishes, courses, setCourses, saving, submit };
}

interface MenuSheetProps {
  /** The menu to correct, which stays on its day; `null` to write another one. */
  menu: CanteenMenu | null;
  onClose: () => void;
}

/** Writes what the canteen serves on a day. */
export function MenuSheet({ menu, onClose }: MenuSheetProps) {
  const form = useMenuForm(menu, onClose);
  return (
    <FormSheet
      visible
      title={menu ? `Menu du ${dayName(menu.date)}` : 'Nouveau menu'}
      onClose={onClose}
      footer={
        <SheetFooter
          submitLabel={menu ? 'Enregistrer' : 'Créer'}
          onSubmit={form.submit}
          onCancel={onClose}
          saving={form.saving}
        />
      }
    >
      {menu ? null : (
        <FormField
          label="Date"
          required
          value={form.date}
          onChangeText={form.setDate}
          error={form.dateError}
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
          value={form.courses[name]}
          onChangeText={(text) => form.setCourses((before) => ({ ...before, [name]: text }))}
        />
      ))}
      <DishChoice chosen={form.dishes} onChange={form.setDishes} />
    </FormSheet>
  );
}
