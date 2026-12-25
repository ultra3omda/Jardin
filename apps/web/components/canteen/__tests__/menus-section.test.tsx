import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { CanteenMenu } from '@/lib/api/canteen';
import type { Dish } from '@/lib/api/canteen-reservation';
import { MenusSection } from '../menus-section';

const dish = (id: string, name: string, allergens: string[], active = true): Dish => ({
  id,
  name,
  allergens,
  ingredients: [],
  active,
});
const COUSCOUS = dish('d1', 'Couscous royal', ['gluten', 'amandes']);
const YOGURT = dish('d2', 'Yaourt', []);
const SOUP = dish('d3', 'Soupe de poisson', ['poisson'], false);
/** No longer in the catalogue, still on the menu that serves it. */
const REMOVED = dish('d9', 'Brik au thon', ['œuf', 'poisson']);

const menu = (dishes: Dish[], rest: Partial<CanteenMenu> = {}): CanteenMenu => ({
  id: 'm1',
  date: '2026-12-24',
  starter: null,
  main: null,
  dessert: null,
  vegetarian: null,
  dishes,
  allergens: dishes.flatMap(({ allergens }) => allergens),
  createdAt: '',
  updatedAt: '',
  ...rest,
});

function openMenus({
  menus = [],
  catalogue = () => [COUSCOUS, YOGURT, SOUP],
  canManage = true,
}: { menus?: CanteenMenu[]; catalogue?: () => unknown; canManage?: boolean } = {}) {
  const register = fakeRegister('/api/canteen-menus', menus);
  const requested = fakeSchoolApi({ ...register.routes, '/api/canteen/dishes': catalogue });
  renderScreen(<MenusSection canManage={canManage} />);
  return { user: userEvent.setup(), writes: register.writes, requested };
}

const served = () =>
  within(screen.getByRole('dialog')).getByRole('group', { name: 'Plats servis' });
const tick = (name: RegExp) => within(served()).getByRole('checkbox', { name });

beforeEach(() => signIn('STAFF'));
afterEach(closeSchool);

describe('Menus de la cantine', () => {
  it('shows parents the dishes of a day and their allergens', async () => {
    const { requested } = openMenus({ menus: [menu([COUSCOUS, YOGURT])], canManage: false });

    const day = (await screen.findByText('jeudi 24 décembre 2026')).closest('article');

    expect(day).toHaveTextContent('Couscous royal, Yaourt');
    expect(day).toHaveTextContent('gluten, amandes');
    // The catalogue is closed to them: asking for it would only be refused.
    expect(requested.some((url) => url.startsWith('/api/canteen/dishes'))).toBe(false);
  });

  it('does not repeat the dishes that a course names already', async () => {
    const courses = { main: 'Couscous royal', vegetarian: 'Yaourt' };
    openMenus({ menus: [menu([COUSCOUS, YOGURT], courses)], canManage: false });

    const day = (await screen.findByText('jeudi 24 décembre 2026')).closest('article');

    expect(day).toHaveTextContent(/Plat\s*Couscous royal.*Yaourt.*gluten, amandes/);
    expect(day).not.toHaveTextContent('Plats servis');
  });

  it('says that the allergens of a menu are missing instead of leaving a blank', async () => {
    openMenus({ menus: [menu([], { main: 'Couscous' })], canManage: false });

    const day = (await screen.findByText('jeudi 24 décembre 2026')).closest('article');

    expect(day).toHaveTextContent(/Allergènes\s*Non renseignés/);
  });

  it('puts dishes of the catalogue on a new menu, those put aside not being proposed', async () => {
    const { user, writes } = openMenus();
    await user.click((await screen.findAllByRole('button', { name: 'Ajouter un menu' }))[0]);

    expect(await within(served()).findAllByRole('checkbox')).toHaveLength(2);
    expect(served()).toHaveTextContent('Couscous royalgluten, amandes');
    expect(served()).toHaveTextContent('YaourtAllergènes non renseignés');
    await user.type(screen.getByLabelText('Date'), '2026-12-24');
    await user.click(tick(/Couscous royal/));
    await user.click(screen.getByRole('button', { name: 'Ajouter' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].body).toMatchObject({ date: '2026-12-24', dishIds: ['d1'] });
  });

  it('keeps a dish removed from the catalogue until somebody unticks it', async () => {
    const { user, writes } = openMenus({ menus: [menu([REMOVED])] });
    await user.click(await screen.findByRole('button', { name: /^Modifier/ }));

    await waitFor(() => expect(tick(/Couscous royal/)).not.toBeChecked());
    expect(tick(/Brik au thon/)).toBeChecked();
    await user.click(tick(/Yaourt/));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].body).toMatchObject({ dishIds: ['d9', 'd2'] });

    await user.click(await screen.findByRole('button', { name: /^Modifier/ }));
    await user.click(tick(/Brik au thon/));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1].body).toMatchObject({ dishIds: [] });
  });

  it('says that the catalogue cannot be read, and recovers on retry', async () => {
    let isDown = true;
    const { user } = openMenus({ catalogue: () => (isDown ? refuse(503) : [COUSCOUS]) });
    await user.click((await screen.findAllByRole('button', { name: 'Ajouter un menu' }))[0]);
    await within(served()).findByText('Impossible de charger les plats.');

    isDown = false;
    await user.click(within(served()).getByRole('button', { name: 'Réessayer' }));

    expect(await within(served()).findByRole('checkbox')).toBeInTheDocument();
  });

  it('refuses a menu of more than twenty dishes before sending it', async () => {
    const many = Array.from({ length: 21 }, (_, i) => dish(`x${i}`, `Plat ${i + 1}`, []));
    const { user, writes } = openMenus({ menus: [menu(many)] });
    await user.click(await screen.findByRole('button', { name: /^Modifier/ }));

    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await within(served()).findByRole('alert')).toHaveTextContent(
      'Choisissez-en 20 au plus.',
    );
    expect(writes).toEqual([]);
  });
});
