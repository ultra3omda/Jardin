import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  closeSchool,
  fakeSchoolApi,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { CanteenMenu } from '@/lib/api/canteen';
import type { Meal, ReserveClassResult } from '@/lib/api/canteen-reservation';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToastStore } from '@/lib/ui/use-toast';
import fr from '@/messages/fr/index';
import { ReservationsClient } from '../reservations-client';

const TODAY = '2026-12-02';

const meal = (studentId: string, studentName: string, rest: Partial<Meal> = {}): Meal => ({
  id: `meal-${studentId}`,
  studentId,
  studentName,
  className: 'CP-A',
  date: `${TODAY}T00:00:00.000Z`,
  status: 'RESERVED',
  regime: 'STANDARD',
  dietNotes: null,
  allergies: [],
  warnings: [],
  ...rest,
});

const LINA = meal('s1', 'Lina Ben Ali', {
  regime: 'HALAL',
  dietNotes: 'Son propre pain',
  allergies: [
    { source: 'MEAL_PLAN', text: 'Arachides' },
    { source: 'HEALTH_RECORD', text: 'arachides' },
    { source: 'DIETARY_RESTRICTIONS', text: 'Pas de fruits à coque' },
  ],
  warnings: [
    { dish: 'Couscous royal', contains: 'amandes', allergy: 'Pas de fruits à coque' },
    { dish: 'Gâteau aux noix', contains: 'Gâteau aux noix', allergy: 'Pas de fruits à coque' },
  ],
});
const ADAM = meal('s2', 'Adam Mansour', { className: 'CE1', status: 'SERVED' });
const ELYES = meal('s3', 'Élyes Zouari', {
  status: 'CANCELLED',
  allergies: [{ source: 'HEALTH_RECORD', text: 'Lait' }],
  warnings: [{ dish: 'Yaourt', contains: 'lait', allergy: 'Lait' }],
});

const MENU: CanteenMenu = {
  id: 'm1',
  date: TODAY,
  starter: 'Salade verte',
  main: null,
  dessert: null,
  vegetarian: null,
  dishes: [
    { id: 'd1', name: 'Couscous royal', allergens: ['gluten', 'amandes'] },
    { id: 'd2', name: 'Yaourt', allergens: ['lait'] },
  ],
  allergens: ['amandes', 'gluten', 'lait'],
  createdAt: '',
  updatedAt: '',
};

function openKitchen({
  meals = [LINA, ADAM, ELYES],
  menus = [MENU],
  booked = { created: 0, alreadyReserved: 0, cancelled: 0, total: 0 },
  book = () => refuse(404),
}: {
  meals?: Meal[];
  menus?: CanteenMenu[];
  booked?: ReserveClassResult;
  book?: (studentId: string) => unknown;
} = {}) {
  const pupils = [pupil('s1', 'Lina', 'Ben Ali'), pupil('s4', 'Nour', 'Trabelsi')];
  const requested = fakeSchoolApi({
    '/api/classes': () => ({
      items: [{ id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' }],
      total: 1,
    }),
    '/api/students/directory': () => ({ items: pupils, total: pupils.length }),
    '/api/canteen-menus': () => ({ items: menus, total: menus.length }),
    '/api/canteen/reservations': (_, init) =>
      init?.method === 'POST' ? book(JSON.parse(String(init.body)).studentId) : meals,
    '/api/canteen/reservations/class': () => booked,
  });
  renderScreen(<ReservationsClient />);
  return { user: userEvent.setup(), requested };
}

const rowOf = (name: string) => screen.findByRole('row', { name: new RegExp(name) });
const lastToast = () => useToastStore.getState().toasts.at(-1);

beforeEach(() => {
  signIn('STAFF');
  useToastStore.setState({ toasts: [] });
  // One in the morning at the school, still the evening before in UTC and in Tunisia.
  useAuthStore.setState({ tenant: { timezone: 'Asia/Dubai' } as AuthTenant });
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01T21:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  closeSchool();
});

describe('Repas du jour, vus par la cuisine', () => {
  it('opens on every meal of the day it is at the school', async () => {
    const { requested } = openKitchen();

    expect(await rowOf('Adam Mansour')).toHaveTextContent('CE1');
    expect(screen.getByLabelText('Date')).toHaveValue(TODAY);
    expect(requested).toContain(`/api/canteen/reservations?date=${TODAY}`);
  });

  it('shows the diet and the allergies of each child, and who wrote them', async () => {
    openKitchen();

    const row = await rowOf('Lina Ben Ali');

    expect(row).toHaveTextContent('Halal : Son propre pain');
    expect(row).toHaveTextContent('Allergie : Arachides (fiche régime, dossier de santé)');
    expect(row).toHaveTextContent('Restriction : Pas de fruits à coque (dossier de santé)');
  });

  it('names the children and the dishes to check before serving', async () => {
    openKitchen();

    const watch = await screen.findByRole('alert');

    expect(watch).toHaveTextContent('À vérifier avant de servir');
    const [lina, ...others] = within(watch).getAllByRole('listitem');
    expect(lina).toHaveTextContent('Lina Ben Ali');
    expect(lina).toHaveTextContent('Couscous royal (amandes)');
    expect(lina).toHaveTextContent('Gâteau aux noix');
    expect(lina).not.toHaveTextContent('(Gâteau aux noix)');
    expect(lina).toHaveTextContent('Pas de fruits à coque');
    // The meal of Élyes is cancelled: nothing will be served to him.
    expect(others).toEqual([]);
    expect(await rowOf('Lina Ben Ali')).toHaveTextContent('À vérifier : Couscous royal (amandes)');
  });

  it('names once a dish that goes against two notes', async () => {
    const yoghurt = { dish: 'Yaourt', contains: 'lait' };
    const warnings = ['Lait', 'Sans lait de vache'].map((allergy) => ({ ...yoghurt, allergy }));
    openKitchen({ meals: [{ ...LINA, warnings }] });

    expect(within(await screen.findByRole('alert')).getByRole('listitem')).toHaveTextContent(
      'Lina Ben Ali (CP-A) : Yaourt (lait). Noté : « Lait », « Sans lait de vache ».',
    );
    const row = within(await rowOf('Lina Ben Ali'));
    expect(row.getByText('À vérifier : Yaourt (lait)')).toBeVisible();
  });

  it('raises no alarm when no dish matches an allergy', async () => {
    openKitchen({ meals: [ADAM] });

    await rowOf('Adam Mansour');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('counts the meals of each diet, without the cancelled ones', async () => {
    openKitchen();

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('2 repas : 1 Standard, 1 Halal'),
    );
  });

  it('gives nothing to do for a meal already served, and a cancelled one can be booked', async () => {
    openKitchen();

    expect(within(await rowOf('Adam Mansour')).queryByRole('button')).not.toBeInTheDocument();
    expect(
      within(await rowOf('Élyes Zouari')).getByRole('button', {
        name: 'Réserver : Élyes Zouari',
      }),
    ).toBeEnabled();
  });

  it('says that nobody eats that day', async () => {
    openKitchen({ meals: [] });

    expect(await screen.findByText('Aucun repas réservé ce jour-là.')).toBeInTheDocument();
  });
});

describe('Menu du jour, au-dessus des repas', () => {
  it('shows what is served and its allergens', async () => {
    const { requested } = openKitchen();

    const menu = await screen.findByRole('region', { name: 'Menu du mercredi 2 décembre' });

    expect(menu).toHaveTextContent('Salade verte');
    expect(menu).toHaveTextContent('Couscous royal, Yaourt');
    expect(menu).toHaveTextContent('amandes, gluten, lait');
    expect(requested).toContain(`/api/canteen-menus?from=${TODAY}&to=${TODAY}`);
  });

  it('does not let an empty list of allergens pass for a safe menu', async () => {
    openKitchen({ menus: [{ ...MENU, dishes: [], allergens: [] }] });

    expect(await screen.findByRole('region', { name: /Menu du/ })).toHaveTextContent(
      'Non renseignés',
    );
  });

  it('says that nothing is compared on a day without a menu', async () => {
    openKitchen({ menus: [] });

    expect(await screen.findByRole('region', { name: /Menu du/ })).toHaveTextContent(
      'les allergies des enfants ne sont comparées à aucun plat',
    );
  });
});

describe('Réserver pour une classe', () => {
  async function chooseClass(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByRole('option', { name: 'CP-A' });
    await user.selectOptions(screen.getByLabelText('Classe'), 'CP-A');
    await rowOf('Nour Trabelsi.*Non réservé');
  }

  it.each([
    [{ created: 28, alreadyReserved: 0, cancelled: 0, total: 28 }, '28 repas réservés.'],
    [
      { created: 1, alreadyReserved: 23, cancelled: 4, total: 28 },
      '1 repas réservé. 23 élèves en avaient déjà un. 4 repas annulés restent annulés.',
    ],
    [
      { created: 0, alreadyReserved: 27, cancelled: 1, total: 28 },
      '0 repas réservé. 27 élèves en avaient déjà un. 1 repas annulé reste annulé.',
    ],
  ])('says what was booked and what was left alone: %j', async (booked, sentence) => {
    const { user } = openKitchen({ meals: [LINA], booked });
    await chooseClass(user);

    await user.click(screen.getByRole('button', { name: 'Réserver toute la classe' }));

    await waitFor(() => expect(lastToast()).toMatchObject({ message: sentence }));
  });

  it('says why a meal cannot be booked', async () => {
    const { user } = openKitchen({ meals: [] });
    await chooseClass(user);

    await user.click(screen.getByRole('button', { name: 'Réserver : Nour Trabelsi' }));

    const message = fr.errors.status['404'];
    await waitFor(() => expect(lastToast()).toMatchObject({ variant: 'error', message }));
  });

  it('leaves the refusal of one pupil on screen when the meal of the next is booked', async () => {
    const book = (studentId: string) => (studentId === 's4' ? refuse(404) : LINA);
    const { user } = openKitchen({ meals: [], book });
    await chooseClass(user);

    await user.click(screen.getByRole('button', { name: 'Réserver : Nour Trabelsi' }));
    await waitFor(() => expect(lastToast()).toMatchObject({ variant: 'error' }));
    await user.click(screen.getByRole('button', { name: 'Réserver : Lina Ben Ali' }));

    await waitFor(() => expect(lastToast()).toMatchObject({ message: 'Repas réservé.' }));
    const shown = useToastStore.getState().toasts.map(({ variant }) => variant);
    expect(shown).toEqual(['error', 'success']);
  });
});
