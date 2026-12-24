/** Two weeks of meals, who eats at school, and what they may not eat. */
import type { MealRegime, ReservationStatus } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { addDays, instantAt } from '../demo-clock';
import { pupilNamed, type DemoPupil, type DemoSchool } from '../demo-school';
import { draw } from '../draw';
import type { RowOf, SchoolRows } from '../school-rows';
import { wasHere } from './presence';

interface DishPlan {
  name: string;
  ingredients: string[];
  allergens: string[];
}

const dish = (name: string, ingredients: string[], allergens: string[] = []): DishPlan => ({
  name,
  ingredients,
  allergens,
});

/** The courses of a menu; each one comes back at its own pace, so that no day looks like another. */
const COURSES = {
  starter: [
    dish('Chorba au frik', ['Blé vert', 'Tomate', 'Agneau'], ['Gluten']),
    dish('Salade de carottes', ['Carotte', 'Citron', 'Huile d’olive']),
    dish('Salade méchouia', ['Poivron', 'Tomate', 'Ail']),
  ],
  main: [
    dish('Couscous au poulet', ['Semoule', 'Poulet', 'Pois chiches'], ['Gluten']),
    dish('Riz au poisson', ['Riz', 'Dorade', 'Tomate'], ['Poisson']),
    dish('Pâtes à la viande hachée', ['Pâtes', 'Bœuf', 'Tomate'], ['Gluten']),
    dish('Poulet rôti et pommes de terre', ['Poulet', 'Pomme de terre', 'Thym']),
    dish('Boulettes et purée', ['Bœuf', 'Pomme de terre', 'Lait'], ['Lait']),
  ],
  vegetarian: [
    dish('Couscous aux légumes', ['Semoule', 'Courgette', 'Pois chiches'], ['Gluten']),
    dish('Gratin de légumes', ['Courgette', 'Pomme de terre', 'Fromage'], ['Lait']),
    dish('Lentilles à la tomate', ['Lentilles', 'Tomate', 'Carotte']),
    dish('Omelette aux herbes', ['Œuf', 'Persil'], ['Œuf']),
  ],
  dessert: [
    dish('Oranges de Nabeul', ['Orange']),
    dish('Yaourt nature', ['Lait'], ['Lait']),
    dish('Crème aux amandes', ['Lait', 'Amande'], ['Lait', 'Fruits à coque']),
  ],
};

export interface DietPlan {
  pupil: string;
  regime?: MealRegime;
  allergies?: string;
  notes?: string;
}

export interface CanteenPlan {
  diets: DietPlan[];
  /** How many of the other children eat at school, out of a hundred. */
  share: number;
}

export function canteenRows(school: DemoSchool, plan: CanteenPlan): SchoolRows {
  const diets = new Map(plan.diets.map((diet) => [pupilNamed(school, diet.pupil).id, diet]));
  const eaters = school.pupils.filter(
    ({ id, key }) => diets.has(id) || draw(`${key} eats at school`, 1, 100) <= plan.share,
  );
  return {
    Dish: Object.values(COURSES)
      .flat()
      .map((course) => ({ id: dishId(school, course), ...course })),
    CanteenMenu: school.clock.mealDays.map((day, i) => menuRow(school, day, i)),
    MealPlan: eaters.map((pupil) => dietRow(school, pupil, diets.get(pupil.id))),
    CanteenReservation: eaters.flatMap((pupil) => mealRows(school, pupil)),
  };
}

const dishId = (school: DemoSchool, { name }: DishPlan): string => school.rowId('dish', name);

function menuRow(school: DemoSchool, day: string, position: number): RowOf<'CanteenMenu'> {
  const { starter, main, dessert, vegetarian } = COURSES;
  const served = [starter, main, dessert, vegetarian].map(
    (courses) => courses[position % courses.length],
  );
  return {
    id: school.rowId('menu', day),
    date: toDateColumn(day),
    starter: served[0].name,
    main: served[1].name,
    dessert: served[2].name,
    vegetarian: served[3].name,
    dishIds: served.map((course) => dishId(school, course)),
  };
}

function dietRow(
  school: DemoSchool,
  { id, key }: DemoPupil,
  { regime = 'STANDARD', allergies, notes }: Partial<DietPlan> = {},
): RowOf<'MealPlan'> {
  return { id: school.rowId('diet', key), studentId: id, regime, allergies, notes };
}

const BOOKED_AT = '10:00';
const BOOKED_DAYS_BEFORE = 7;
/** The Friday of next week, among the days of the menus: the demo parent has cancelled it. */
const CANCELLED_MEAL = 10;

/** Booked for the two weeks; a child who does not come does not eat. */
function mealRows(school: DemoSchool, pupil: DemoPupil): RowOf<'CanteenReservation'>[] {
  const { mealDays, today, pastDays } = school.clock;
  const bookedOn = addDays(mealDays[0], -BOOKED_DAYS_BEFORE);
  const isFirstOfDemoParent = pupil.id === school.children[0]?.id;
  return mealDays.map((day, i) => {
    const daysAgo = [today, ...pastDays].indexOf(day);
    const isAway = daysAgo >= 0 && !wasHere(school, pupil, daysAgo);
    const isCancelled = isAway || (isFirstOfDemoParent && i === CANCELLED_MEAL);
    return {
      id: school.rowId('meal', pupil.key, day),
      studentId: pupil.id,
      date: toDateColumn(day),
      status: isCancelled ? 'CANCELLED' : statusOn(day, today),
      createdById: pupil.motherId,
      createdAt: instantAt(bookedOn, BOOKED_AT),
    };
  });
}

const statusOn = (day: string, today: string): ReservationStatus =>
  day < today ? 'SERVED' : 'RESERVED';
