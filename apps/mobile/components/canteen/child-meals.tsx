import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { isoDateIn, whose } from '@ecole-saas/shared';
import { Button, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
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
    // After a refusal too: the meal may have been served or cancelled by the school meanwhile.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: MEALS_KEY }),
  });

  if (meals.isPending) {
    return <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />;
  }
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
        return (
          <MealDayCard
            key={day}
            day={day}
            isToday={day === today}
            meal={meal}
            isBusy={change.isPending}
            onToggle={() => change.mutate({ day, booked })}
          >
            {change.variables?.day === day ? <Outcome change={change} /> : null}
            <DayMenu menus={menus} day={day} />
          </MealDayCard>
        );
      })}
    </>
  );
}

/** Every meal carries the diet of the child as it is written now: any of them tells it. */
function KnownDiet({ child, meal }: { child: MyChild; meal: Meal }) {
  const { t } = useTranslation();
  return (
    <View
      style={{
        gap: 6,
        padding: 14,
        marginBottom: 12,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.white,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
      >
        {t('canteen.knownOf', whose(child.firstName))}
      </Text>
      <PupilDiet meal={meal} />
      {meal.allergies.length === 0 ? (
        <Text style={{ fontSize: 13, color: colors.ink[700] }}>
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
  const tint = error ? colors.ambre : colors.teal;
  return (
    <View
      accessibilityRole={error ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 12,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: tint[100],
        backgroundColor: tint[50],
      }}
    >
      <Ionicons name={error ? 'alert-circle' : 'checkmark-circle'} size={18} color={tint[700]} />
      <Text style={{ flex: 1, fontSize: 13, color: colors.ink[700] }}>
        {error ? t(notDone, { day, reason: error.message }) : t(done, { day })}
      </Text>
    </View>
  );
}

function MissingMenus({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 8, marginBottom: 12 }}>
      <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.ink[700] }}>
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
  return <Text style={{ fontSize: 13, color: colors.ink[500] }}>{t('canteen.noMenuYet')}</Text>;
}
