import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  StatusChip,
  Text,
} from '@klasso/ui-mobile';
import { DayField } from '@/components/school-life/day-field';
import { useMealsOfDay, useMenusBetween, type CanteenMenu, type Meal } from '@/lib/api/canteen';
import { MEAL_REGIMES } from '@/lib/api/meal-plans';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { SPOTS } from '@/lib/illustrations';
import { listOf } from '@/lib/i18n/punctuation';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { AllergyWatch } from './allergy-watch';
import { dayName } from './day-name';
import { MenuContents } from './menu-contents';
import { DishesToCheck, PupilDiet } from './pupil-diet';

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
      contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
      ListHeaderComponent={
        <View style={{ gap: 16 }}>
          <DayField day={day} onDay={setDay} />
          <Card style={{ gap: 8 }}>
            <Text variant="cardTitle" accessibilityRole="header">
              {t('canteen.menuOn', { day: dayName(day) })}
            </Text>
            <DayMenu menus={menus} />
          </Card>
          {meals.data ? <AllergyWatch meals={meals.data} /> : null}
          {meals.data?.length ? <ToCook meals={meals.data} /> : null}
        </View>
      }
      ListEmptyComponent={<NoMeal meals={meals} />}
    />
  );
}

const isToCook = ({ status }: Meal) => status !== 'CANCELLED';

/** "32 repas : 20 Standard, 8 Halal, 4 Végétarien": what to cook, cancelled meals left out. */
function mealsByDiet(meals: Meal[]): string {
  const toCook = meals.filter(isToCook);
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

/** What the kitchen counts before the names: how many to cook, and how many are already served. */
function ToCook({ meals }: { meals: Meal[] }) {
  const { t } = useTranslation();
  const toCook = meals.filter(isToCook);
  const served = toCook.filter(({ status }) => status === 'SERVED').length;
  return (
    <View style={{ gap: 2 }}>
      <Text variant="hintStrong">{mealsByDiet(meals)}</Text>
      {toCook.length > 0 ? (
        <Text variant="hint" tone="muted" accessibilityLiveRegion="polite">
          {t('canteen.servedOf', { count: served, total: toCook.length })}
        </Text>
      ) : null}
    </View>
  );
}

/** Without a menu, no allergy can be compared with a dish: it says so. */
function DayMenu({ menus }: { menus: ReturnType<typeof useMenusBetween> }) {
  const { t } = useTranslation();
  if (menus.isPending) return <Skeleton height={40} />;
  if (!menus.data) {
    return (
      <>
        <Text variant="hint" accessibilityRole="alert">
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
  return <Text variant="hint">{t('canteen.noMenuThatDay')}</Text>;
}

function NoMeal({ meals }: { meals: ReturnType<typeof useMealsOfDay> }) {
  const { t } = useTranslation();
  if (meals.isPending) {
    return (
      <View style={{ gap: 12 }} accessibilityRole="progressbar">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={96} shape="block" />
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
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text variant="cardTitle" tone={meal.status === 'CANCELLED' ? 'muted' : 'default'}>
            {meal.studentName}
          </Text>
          {meal.className ? (
            <Text variant="hint" tone="muted">
              {meal.className}
            </Text>
          ) : null}
        </View>
        <StatusChip
          domain="reservation"
          value={meal.status}
          label={t(`canteen.status.${meal.status}`)}
        />
      </View>
      <PupilDiet meal={meal} />
      <DishesToCheck meal={meal} />
    </Card>
  );
}
