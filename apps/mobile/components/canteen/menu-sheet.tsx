import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { changedFields, isoDateIn, onlyChanged } from '@ecole-saas/shared';
import { FormField, FormSheet, haptic } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import {
  MEALS_KEY,
  MENUS_KEY,
  createCanteenMenu,
  updateCanteenMenu,
  type CanteenMenu,
} from '@/lib/api/canteen';
import { isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { dayName } from './day-name';
import { DishChoice } from './dish-choice';

/** The longest text the API takes. */
const MAX_COURSE_LENGTH = 200;

const COURSES = ['starter', 'main', 'dessert', 'vegetarian'] as const;

const coursesOf = (menu: CanteenMenu | null) => ({
  starter: menu?.starter ?? '',
  main: menu?.main ?? '',
  dessert: menu?.dessert ?? '',
  vegetarian: menu?.vegetarian ?? '',
});

const idsOf = (dishes: CanteenMenu['dishes']) => dishes.map(({ id }) => id);

/** What is typed in the form, and what saving it does. */
function useMenuForm(menu: CanteenMenu | null, onSaved: () => void) {
  const queryClient = useQueryClient();
  const timeZone = useSchoolTimeZone();
  const [date, setDate] = useState(() => isoDateIn(timeZone));
  const [dateError, setDateError] = useState<string>();
  const [opened] = useState(() => ({ ...coursesOf(menu), dishIds: idsOf(menu?.dishes ?? []) }));
  const [dishes, setDishes] = useState(menu?.dishes ?? []);
  const [courses, setCourses] = useState(() => coursesOf(menu));

  const saving = useMutation({
    mutationFn: () => {
      const content = { ...courses, dishIds: idsOf(dishes) };
      return menu
        ? updateCanteenMenu(menu.id, onlyChanged(content, changedFields(opened, content)))
        : createCanteenMenu({ date, ...content });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MENUS_KEY });
      void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
      haptic('success');
      onSaved();
    },
  });

  function submit() {
    const isDay = Boolean(menu) || isCalendarDay(date);
    setDateError(isDay ? undefined : i18n.t('fields.writeDate'));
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
  const { t } = useTranslation();
  const form = useMenuForm(menu, onClose);
  return (
    <FormSheet
      visible
      title={menu ? t('canteen.menuOn', { day: dayName(menu.date) }) : t('canteen.newMenu')}
      onClose={onClose}
      isBusy={form.saving.isPending}
      footer={
        <SheetFooter
          submitLabel={menu ? t('common.save') : t('common.create')}
          onSubmit={form.submit}
          onCancel={onClose}
          saving={form.saving}
        />
      }
    >
      {menu ? null : (
        <FormField
          label={t('fields.date')}
          required
          value={form.date}
          onChangeText={form.setDate}
          error={form.dateError}
          placeholder={t('fields.dateFormat')}
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      )}
      {COURSES.map((course) => (
        <FormField
          key={course}
          label={
            course === 'vegetarian' ? t('canteen.vegetarianOption') : t(`canteen.courses.${course}`)
          }
          placeholder={t(`canteen.examples.${course}`)}
          maxLength={MAX_COURSE_LENGTH}
          value={form.courses[course]}
          onChangeText={(text) => form.setCourses((before) => ({ ...before, [course]: text }))}
        />
      ))}
      <DishChoice chosen={form.dishes} onChange={form.setDishes} />
    </FormSheet>
  );
}
