import { vi } from 'vitest';

import { currentSchoolYear, DEFAULT_TIME_ZONE } from '@ecole-saas/shared';
import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { Toaster } from '@/components/ui/toaster';
import type { CanteenMenu, MealPlan } from '@/lib/api/canteen';
import type { Dish, Meal } from '@/lib/api/canteen-reservation';
import { pupil } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openFromMenu, openWindow, press, sendAsItIs } from '@/lib/test-utils/without-words';
import { REGIMES } from '@/lib/validation/canteen.schemas';

import CanteenDishesPage from '../dishes/page';
import CanteenPage from '../page';
import CanteenReservationsPage from '../reservations/page';
import CanteenStatsPage from '../stats/page';

// The tab that is shown is in the address.
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const COUSCOUS: Dish = {
  id: 'd1',
  name: 'كسكسي بالخضر',
  ingredients: ['سميد', 'جزر'],
  allergens: ['غلوتين'],
  active: true,
};
const YOGHURT: Dish = {
  ...COUSCOUS,
  id: 'd2',
  name: 'ياغرت',
  ingredients: [],
  allergens: [],
  active: false,
};
const MENU: CanteenMenu = {
  id: 'm1',
  date: '2026-10-14',
  starter: 'سلطة',
  main: null,
  dessert: 'تفاح',
  vegetarian: 'خضر في الفرن',
  dishes: [COUSCOUS, YOGHURT],
  allergens: ['غلوتين', 'حليب'],
  createdAt: '',
  updatedAt: '',
};
const BY_HAND: CanteenMenu = { ...MENU, id: 'm2', date: '2026-10-15', dishes: [], allergens: [] };
const DIET: MealPlan = {
  id: 'p1',
  studentId: 's1',
  studentName: 'لينا بن علي',
  regime: 'STANDARD',
  allergies: 'الفول السوداني',
  active: true,
  notes: null,
  createdAt: '',
  updatedAt: '',
};
const MEAL: Meal = {
  id: 'r1',
  studentId: 's1',
  studentName: 'لينا بن علي',
  className: 'الأولى أ',
  date: '2026-10-14',
  status: 'RESERVED',
  regime: 'HALAL',
  dietNotes: 'خبزها معها',
  allergies: [
    { source: 'MEAL_PLAN', text: 'القمح' },
    { source: 'HEALTH_RECORD', text: 'القمح' },
    { source: 'DIETARY_RESTRICTIONS', text: 'دون مكسرات' },
  ],
  warnings: [{ dish: 'كسكسي بالخضر', contains: 'غلوتين', allergy: 'القمح' }],
};
const meals: Meal[] = [
  MEAL,
  { ...MEAL, id: 'r2', studentId: 's2', status: 'SERVED', regime: 'STANDARD', className: null },
  { ...MEAL, id: 'r3', studentId: 's3', status: 'CANCELLED' },
];

const staff = {
  role: 'STAFF',
  routes: {
    '/api/canteen-menus': () => ({ items: [MENU, BY_HAND], total: 40 }),
    '/api/meal-plans': () => ({
      items: REGIMES.map((regime, i) => ({ ...DIET, id: regime, regime, active: i > 0 })),
      total: 5,
    }),
    '/api/canteen/dishes': () => [COUSCOUS, YOGHURT],
    '/api/classes': () => ({
      items: [currentSchoolYear(DEFAULT_TIME_ZONE), '2024-2025'].map((schoolYear, i) => ({
        id: `c${i + 1}`,
        name: 'الأولى أ',
        level: 'الأولى',
        schoolYear,
      })),
      total: 2,
    }),
    '/api/students/directory': () => ({
      items: [
        { ...pupil('s1', 'لينا', 'بن علي'), className: 'الأولى أ' },
        { ...pupil('s4', 'نور', 'الطرابلسي'), className: null },
      ],
      total: 2,
    }),
    '/api/canteen/reservations': () => meals,
    '/api/canteen/reservations/class': () => ({
      created: 1,
      alreadyReserved: 23,
      cancelled: 4,
      total: 28,
    }),
    '/api/canteen/reservations/stats': () => ({
      perDay: [{ date: '2026-10-14', count: 12 }],
      regimes: REGIMES.map((regime, i) => ({ regime, count: i + 1 })),
    }),
  },
} as const;
const menus = { ...staff, page: () => <CanteenPage /> };
const diets = { ...staff, page: () => <MealPlansSection canManage /> };
const dishes = { ...staff, page: () => <CanteenDishesPage /> };
/** With the messages of the page: what was booked is said there. */
const Kitchen = () => (
  <>
    <CanteenReservationsPage />
    <Toaster />
  </>
);
const kitchen = { ...staff, page: () => <Kitchen /> };

const chooseClass = async (user: UserEvent) => {
  await screen.findByRole('option', { name: 'الأولى أ' });
  await user.selectOptions(screen.getByRole('combobox'), 'c1');
  await screen.findByRole('row', { name: /نور/ });
};

readsInArabic('The menus, one about to be removed', {
  ...menus,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A menu being corrected', {
  ...menus,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A menu, sent without anything', {
  ...menus,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('A menu to write when the catalogue is empty', {
  ...menus,
  routes: { ...staff.routes, '/api/canteen/dishes': () => [] },
  open: async (user) => openWindow(user, 0),
});

readsInArabic('A menu to write when the catalogue does not load', {
  ...menus,
  routes: { '/api/canteen-menus': staff.routes['/api/canteen-menus'] },
  open: async (user) => openWindow(user, 0),
});

readsInArabic('The diets, one about to be removed', {
  ...diets,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A diet being corrected', {
  ...diets,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A diet, sent without anything', {
  ...diets,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The dishes, one about to be removed', {
  ...dishes,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A dish being corrected', {
  ...dishes,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A dish, sent without anything', {
  ...dishes,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The meals of the day', kitchen);

readsInArabic('The meals of a class, once it is booked', {
  ...kitchen,
  open: async (user) => {
    await chooseClass(user);
    await press(user, 0);
    await screen.findByText(/23/);
  },
});

readsInArabic('The figures of the canteen', { ...staff, page: () => <CanteenStatsPage /> });

readsInArabic('The menus, for a parent', { ...menus, role: 'PARENT' });
