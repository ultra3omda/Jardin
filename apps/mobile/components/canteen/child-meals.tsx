import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { isoDateIn, whose } from '@ecole-saas/shared';
import { Button, ErrorState, Notice, Skeleton, Text, haptic } from '@klasso/ui-mobile';
import {
  MEALS_KEY,
  bookMeal,
  cancelMeal,
  useMealsOfChild,
  useMenusBetween,
  type Meal,
} from '@/lib/api/canteen';
import type { MyChild } from '@/lib/api/parent';
import { dayAfter, useSchoolTimeZone } from '@/lib/api/school-day';
import { dayName } from './day-name';
import { MealDayCard } from './meal-day-card';
import { MenuContents } from './menu-contents';
import { PupilDiet } from './pupil-diet';

/** How far a parent plans the meals, today included. */
const DAYS_SHOWN = 7;

interface MealChange {
  day: string;
  /** The booked meal to cancel; none to book one. */
  booked: Meal | undefined;
}

/** What is served in the coming days, and the meals a child has there. */
export function ChildMeals({ child }: { child: MyChild }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const today = isoDateIn(useSchoolTimeZone());
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => dayAfter(today, i));
  const meals = useMealsOfChild(child.id);
  const menus = useMenusBetween(today, dayAfter(today, DAYS_SHOWN - 1));
  const change = useMutation({
    mutationFn: ({ day, booked }: MealChange) =>
      booked ? cancelMeal(booked.id) : bookMeal(child.id, day),
    onSuccess: () => haptic('selection'),
    // After a refusal too: the meal may have been served or cancelled by the school meanwhile.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: MEALS_KEY }),
  });

  if (meals.isPending) return <DaysToCome />;
  if (!meals.data) {
    return (
      <ErrorState
        message={t('canteen.mealsNotLoaded', whose(child.firstName))}
        onRetry={() => void meals.refetch()}
      />
    );
  }
  const [latest] = meals.data;
  return (
    <>
      {latest ? <KnownDiet child={child} meal={latest} /> : null}
      {menus.isError && !menus.data ? <MissingMenus onRetry={() => void menus.refetch()} /> : null}
      {days.map((day) => {
        const meal = meals.data.find(({ date }) => date.startsWith(day));
        const booked = meal?.status === 'RESERVED' ? meal : undefined;
        const isTheirs = change.variables?.day === day;
        return (
          <MealDayCard
            key={day}
            day={day}
            isToday={day === today}
            meal={meal}
            isBusy={change.isPending}
            isChanging={isTheirs && change.isPending}
            onToggle={() => change.mutate({ day, booked })}
          >
            {isTheirs ? <Outcome change={change} /> : null}
            <DayMenu menus={menus} day={day} />
          </MealDayCard>
        );
      })}
    </>
  );
}

/** The days of the week, while their meals are on their way. */
function DaysToCome() {
  const { t } = useTranslation();
  return (
    <View
      style={{ gap: 12 }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
    >
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={128} shape="block" />
      ))}
    </View>
  );
}

/** Every meal carries the diet of the child as it is written now: any of them tells it. */
function KnownDiet({ child, meal }: { child: MyChild; meal: Meal }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 8, marginBottom: 24 }}>
      <Text variant="section" accessibilityRole="header">
        {t('canteen.knownOf', whose(child.firstName))}
      </Text>
      <PupilDiet meal={meal} />
      {meal.allergies.length === 0 ? (
        <Text variant="hint" tone="muted">
          {t('canteen.noAllergyNoted', { name: child.firstName })}
        </Text>
      ) : null}
    </View>
  );
}

function Outcome({
  change: { variables, isSuccess, error },
}: {
  change: { variables: MealChange | undefined; isSuccess: boolean; error: Error | null };
}) {
  const { t } = useTranslation();
  if (!variables || !(isSuccess || error)) return null;
  const day = dayName(variables.day);
  const [done, notDone] = variables.booked
    ? (['canteen.cancelled', 'canteen.notCancelledOn'] as const)
    : (['canteen.booked', 'canteen.notBookedOn'] as const);
  return (
    <Notice
      role={error ? 'negative' : 'positive'}
      accessibilityRole={error ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
    >
      {error ? t(notDone, { day, reason: error.message }) : t(done, { day })}
    </Notice>
  );
}

function MissingMenus({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 8, marginBottom: 12 }}>
      <Text variant="hint" accessibilityRole="alert">
        {t('canteen.menusNotLoaded')}
      </Text>
      <Button label={t('common.retry')} variant="secondary" onPress={onRetry} />
    </View>
  );
}

function DayMenu({ menus, day }: { menus: ReturnType<typeof useMenusBetween>; day: string }) {
  const { t } = useTranslation();
  if (menus.isPending) return <Skeleton height={32} />;
  if (!menus.data) return null;
  const menu = menus.data.find(({ date }) => date === day);
  if (menu) return <MenuContents menu={menu} />;
  return (
    <Text variant="hint" tone="muted">
      {t('canteen.noMenuYet')}
    </Text>
  );
}
