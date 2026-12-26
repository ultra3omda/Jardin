import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { Button, EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { DayField } from '@/components/school-life/day-field';
import { useMealsOfDay, useMenusBetween, type CanteenMenu, type Meal } from '@/lib/api/canteen';
import { MEAL_REGIMES } from '@/lib/api/meal-plans';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { AllergyWatch } from './allergy-watch';
import { dayName } from './day-name';
import { MenuContents } from './menu-contents';
import { DishesToCheck, PupilDiet } from './pupil-diet';
import { SPOTS } from '@/lib/illustrations';

const CARD = {
  gap: 6,
  padding: 14,
  borderRadius: radius.lg,
  borderWidth: 1,
  borderColor: colors.line,
  backgroundColor: colors.white,
} as const;

/** The meals of a day, for whoever cooks and serves them. */
export function MealsSection() {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const [day, setDay] = useState(() => isoDateIn(timeZone));
  const meals = useMealsOfDay(day);
  const menus = useMenusBetween(day, day);
  const refreshControl = useRefreshControl(() => Promise.all([meals.refetch(), menus.refetch()]));

  return (
    <FlatList
      data={meals.data ?? []}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => <MealCard meal={item} />}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, gap: 10 }}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <DayField day={day} onDay={setDay} />
          <View style={CARD}>
            <Text
              accessibilityRole="header"
              style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
            >
              {t('canteen.menuOn', { day: dayName(day) })}
            </Text>
            <DayMenu menus={menus} />
          </View>
          {meals.data ? <AllergyWatch meals={meals.data} /> : null}
          {meals.data?.length ? (
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[700] }}>
              {mealsByDiet(meals.data)}
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={<NoMeal meals={meals} />}
    />
  );
}

/** "32 repas : 20 Standard, 8 Halal, 4 Végétarien": what to cook, cancelled meals left out. */
function mealsByDiet(meals: Meal[]): string {
  const toCook = meals.filter(({ status }) => status !== 'CANCELLED');
  if (toCook.length === 0) return i18n.t('canteen.allCancelled');
  const diets = MEAL_REGIMES.map((regime) => ({
    label: i18n.t(`canteen.regimes.${regime}`),
    count: toCook.filter((meal) => meal.regime === regime).length,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
  return i18n.t('canteen.mealsToCook', {
    count: toCook.length,
    diets: listOf(diets.map(({ label, count }) => `${count} ${label}`)),
  });
}

/** Without a menu, no allergy can be compared with a dish: it says so. */
function DayMenu({ menus }: { menus: ReturnType<typeof useMenusBetween> }) {
  const { t } = useTranslation();
  if (menus.isPending) return <Skeleton height={40} />;
  if (!menus.data) {
    return (
      <>
        <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.ink[700] }}>
          {t('canteen.menuNotLoaded')}
        </Text>
        <Button
          label={t('common.retry')}
          variant="secondary"
          onPress={() => void menus.refetch()}
        />
      </>
    );
  }
  const [menu]: (CanteenMenu | undefined)[] = menus.data;
  if (menu) return <MenuContents menu={menu} />;
  return <Text style={{ fontSize: 13, color: colors.ink[700] }}>{t('canteen.noMenuThatDay')}</Text>;
}

function NoMeal({ meals }: { meals: ReturnType<typeof useMealsOfDay> }) {
  const { t } = useTranslation();
  if (meals.isPending) {
    return (
      <View style={{ gap: 10 }} accessibilityRole="progressbar">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={72} radius={radius.lg} />
        ))}
      </View>
    );
  }
  if (!meals.data) {
    return (
      <ErrorState message={t('canteen.dayMealsNotLoaded')} onRetry={() => void meals.refetch()} />
    );
  }
  return (
    <EmptyState
      picture={SPOTS['cantine-service']}
      title={t('canteen.noMeal')}
      description={t('canteen.noMealText')}
    />
  );
}

function MealCard({ meal }: { meal: Meal }) {
  const { t } = useTranslation();
  const isCancelled = meal.status === 'CANCELLED';
  return (
    <View style={CARD}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text
          style={{
            flex: 1,
            fontSize: 15,
            fontWeight: '700',
            color: isCancelled ? colors.ink[500] : colors.ink[900],
          }}
        >
          {meal.studentName}
        </Text>
        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500] }}>
          {t(`canteen.status.${meal.status}`)}
        </Text>
      </View>
      {meal.className ? (
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>{meal.className}</Text>
      ) : null}
      <PupilDiet meal={meal} />
      <DishesToCheck meal={meal} />
    </View>
  );
}
