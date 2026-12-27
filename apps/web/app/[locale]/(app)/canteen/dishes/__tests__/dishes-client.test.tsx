import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Dish } from '@/lib/api/canteen-reservation';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';
import fr from '@/messages/fr/index';
import { DishesClient } from '../dishes-client';

const COUSCOUS: Dish = {
  id: 'd1',
  name: 'Couscous royal',
  ingredients: ['semoule', 'agneau'],
  allergens: ['gluten', 'amandes'],
  active: true,
};

function openCatalogue(dishes: Dish[], answer: () => unknown = () => ({})) {
  const writes: { method?: string; path: string; body: unknown }[] = [];
  const write = ({ pathname }: URL, { method, body }: RequestInit = {}) => {
    writes.push({ method, path: pathname, body: body ? JSON.parse(String(body)) : undefined });
    return answer();
  };
  fakeSchoolApi({
    '/api/canteen/dishes': (url, init) => (init?.method === 'POST' ? write(url, init) : dishes),
    '/api/canteen/dishes/d1': write,
  });
  renderScreen(<DishesClient />);
  return { user: userEvent.setup(), writes };
}

const lastToast = () => useToastStore.getState().toasts.at(-1);
const inDialog = () => within(screen.getByRole('dialog'));

beforeEach(() => signIn('STAFF'));
afterEach(() => {
  useToastStore.setState({ toasts: [] });
  closeSchool();
});

describe('Plats de la cantine', () => {
  it('shows one button on an empty catalogue: the one that fills it', async () => {
    openCatalogue([]);

    // The empty state takes the place of the skeleton, and its button comes with it: both are
    // waited for, since a slow machine draws them one after the other.
    await waitFor(() => {
      expect(screen.getByRole('status', { name: "Aucun plat pour l'instant." })).toBeVisible();
      expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
        'Créer le premier plat',
      ]);
    });
  });

  it('writes what a dish contains in full, and its state with a shape and a word', async () => {
    openCatalogue([
      COUSCOUS,
      { ...COUSCOUS, id: 'd2', name: 'Yaourt', allergens: [], active: false },
    ]);

    const couscous = await screen.findByRole('row', { name: /Couscous royal/ });
    expect(couscous).toHaveTextContent('semoule, agneau');
    expect(couscous).toHaveTextContent('gluten, amandes');
    const served = within(couscous).getByText('Actif');
    expect(served).toHaveAttribute('data-status', 'positive');
    expect(served.querySelector('svg')).not.toBeNull();
    // Said under the name on a phone, and in its column on a wide screen.
    const aside = within(screen.getByRole('row', { name: /Yaourt/ })).getAllByText('Inactif');
    expect(aside.map((chip) => chip.getAttribute('data-status'))).toEqual(['neutral', 'neutral']);
    expect(screen.getByRole('button', { name: 'Nouveau plat' })).toBeVisible();
  });

  it('adds a dish with its ingredients and allergens', async () => {
    const { user, writes } = openCatalogue([]);
    await user.click(await screen.findByRole('button', { name: 'Créer le premier plat' }));

    await user.type(inDialog().getByLabelText('Nom du plat'), 'Brik au thon');
    await user.type(inDialog().getByLabelText('Ingrédients'), 'feuille de brik, thon,, thon ');
    await user.type(inDialog().getByLabelText('Allergènes'), 'gluten, œuf, poisson');
    await user.click(inDialog().getByRole('button', { name: 'Créer le plat' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(writes).toEqual([
      {
        method: 'POST',
        path: '/api/canteen/dishes',
        body: {
          name: 'Brik au thon',
          ingredients: ['feuille de brik', 'thon'],
          allergens: ['gluten', 'œuf', 'poisson'],
        },
      },
    ]);
  });

  it('reads the commas of an Arabic keyboard: two allergens are not one', async () => {
    const { user, writes } = openCatalogue([]);
    await user.click(await screen.findByRole('button', { name: 'Créer le premier plat' }));

    await user.type(inDialog().getByLabelText('Nom du plat'), 'كسكسي');
    await user.type(inDialog().getByLabelText('Ingrédients'), 'سميد، جزر');
    await user.type(inDialog().getByLabelText('Allergènes'), 'غلوتين، حليب');
    await user.click(inDialog().getByRole('button', { name: 'Créer le plat' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toEqual({
      name: 'كسكسي',
      ingredients: ['سميد', 'جزر'],
      allergens: ['غلوتين', 'حليب'],
    });
  });

  it('corrects the allergens of a dish, down to none', async () => {
    const { user, writes } = openCatalogue([COUSCOUS]);
    await user.click(await inMenu(user, 'Modifier', 'Couscous royal'));

    expect(inDialog().getByLabelText('Nom du plat')).toHaveValue('Couscous royal');
    expect(inDialog().getByLabelText('Ingrédients')).toHaveValue('semoule, agneau');
    const allergens = inDialog().getByLabelText('Allergènes');
    expect(allergens).toHaveValue('gluten, amandes');
    await user.clear(allergens);
    await user.click(inDialog().getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toEqual({
      method: 'PATCH',
      path: '/api/canteen/dishes/d1',
      body: { allergens: [] },
    });
  });

  it('asks for a name, and refuses one that the API would refuse', async () => {
    const { user, writes } = openCatalogue([COUSCOUS]);
    await user.click(await inMenu(user, 'Modifier', 'Couscous royal'));
    const name = inDialog().getByLabelText('Nom du plat');

    await user.clear(name);
    await user.click(inDialog().getByRole('button', { name: 'Enregistrer' }));
    expect(name).toHaveAccessibleDescription('Ce champ est obligatoire.');

    await user.click(name);
    await user.paste('x'.repeat(121));
    await user.click(inDialog().getByRole('button', { name: 'Enregistrer' }));
    expect(name).toHaveAccessibleDescription('Écrivez 120 caractères au plus.');
    expect(writes).toEqual([]);
  });

  it('says in the window why a dish is refused, and keeps what was typed', async () => {
    const { user } = openCatalogue([], () => refuse(503));
    await user.click(await screen.findByRole('button', { name: 'Créer le premier plat' }));

    await user.type(inDialog().getByLabelText('Nom du plat'), 'Brik au thon');
    await user.click(inDialog().getByRole('button', { name: 'Créer le plat' }));

    expect(await inDialog().findByRole('alert')).toHaveTextContent(fr.errors.status.unavailable);
    expect(useToastStore.getState().toasts).toEqual([]);
    expect(inDialog().getByLabelText('Nom du plat')).toHaveValue('Brik au thon');
  });

  it('asks before removing a dish and says that the menus keep it', async () => {
    const { user, writes } = openCatalogue([COUSCOUS], () => null);
    await user.click(await inMenu(user, 'Supprimer', 'Couscous royal'));

    const dialog = screen.getByRole('dialog', { name: 'Supprimer « Couscous royal » ?' });
    expect(dialog).toHaveTextContent(/menus qui le servent déjà le gardent/);
    expect(writes).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({ method: 'DELETE', path: '/api/canteen/dishes/d1' });
  });

  it('puts a dish aside, and says why when it cannot', async () => {
    const { user, writes } = openCatalogue([COUSCOUS], () => refuse(404));

    await user.click(await inMenu(user, 'Désactiver', 'Couscous royal'));

    await waitFor(() => expect(lastToast()?.message).toBe(fr.errors.status['404']));
    expect(writes[0]).toMatchObject({ method: 'PATCH', body: { active: false } });
  });
});
