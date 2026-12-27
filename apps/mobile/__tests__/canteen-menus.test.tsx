/** The menus of the canteen on a phone: written and corrected with the dishes they serve. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

import ManageCanteenScreen from '@/app/(app)/manage/canteen';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

// The part of a screen that is shown is in its address: each test opens the screen afresh.
beforeEach(() => visit('/manage/canteen'));

const DISHES = [
  { id: 'couscous', name: 'Couscous royal', allergens: ['gluten', 'céleri'], active: true },
  { id: 'cake', name: 'Gâteau maison', allergens: [], active: true },
  { id: 'old', name: 'Ancien plat', allergens: [], active: false },
];

/** Serves a dish that has left the catalogue since. */
const MENU = {
  id: 'm1',
  date: '2026-10-15',
  starter: 'Salade',
  main: null,
  dessert: 'Fruit',
  vegetarian: 'Omelette',
  dishes: [{ id: 'soup', name: 'Soupe de poisson', allergens: ['poisson'] }],
  allergens: ['poisson'],
};

async function openMenus(answers = {}) {
  const calls = fakeSchoolApi({
    'GET /api/canteen-menus': () => ({ items: [MENU], total: 1 }),
    'GET /api/canteen/dishes': () => DISHES,
    'POST /api/canteen-menus': () => ({}),
    'PATCH /api/canteen-menus/m1': () => ({}),
    ...answers,
  });
  await open(<ManageCanteenScreen />);
  await press('Menus');
  return calls;
}

beforeEach(() => signIn('STAFF'));
afterEach(close);

it('takes the dishes of a new menu from the catalogue, and says what they contain', async () => {
  const calls = await openMenus();

  await press('Nouveau menu');
  await type('Date', '2026-10-20');
  await press('Plats servis.');
  expect(buttonNames()).not.toContain('Ancien plat');
  await press('Couscous royal');
  await press('Plats servis.');
  await press('Gâteau maison');
  expect(texts()).toEqual(expect.arrayContaining(['gluten, céleri', 'Allergènes non renseignés']));
  await press('Retirer Gâteau maison');
  await press('Créer');

  expect(calls).toContainEqual({
    route: 'POST /api/canteen-menus',
    body: {
      date: '2026-10-20',
      starter: '',
      main: '',
      dessert: '',
      vegetarian: '',
      dishIds: ['couscous'],
    },
  });
});

it('sends only what was corrected in the menu of a day', async () => {
  const calls = await openMenus();

  await press('Modifier le menu du jeudi 15 octobre');
  await type('Plat', 'Poulet rôti');
  await press('Enregistrer');

  expect(calls).toContainEqual({
    route: 'PATCH /api/canteen-menus/m1',
    body: { main: 'Poulet rôti' },
  });
});

it('sends the dishes again once one of them is no longer served', async () => {
  const calls = await openMenus();

  await press('Modifier le menu du jeudi 15 octobre');
  await press('Retirer Soupe de poisson');
  await press('Enregistrer');

  expect(calls).toContainEqual({ route: 'PATCH /api/canteen-menus/m1', body: { dishIds: [] } });
});

it('lets a menu be written when the catalogue does not load', async () => {
  const calls = await openMenus({ 'GET /api/canteen/dishes': () => refuse(503) });

  await press('Nouveau menu');
  expect(texts()).toContain('Impossible de charger les plats.');
  await type('Plat', 'Poisson');
  await press('Créer');

  expect(calls).toContainEqual({
    route: 'POST /api/canteen-menus',
    body: expect.objectContaining({ main: 'Poisson', dishIds: [] }),
  });
});
