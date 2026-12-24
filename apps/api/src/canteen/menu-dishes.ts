import type { Prisma } from '@prisma/client';

import type { ServedDish } from './allergens';

interface MenuDish {
  id: string;
  name: string;
  allergens: string[];
  ingredients: string[];
}

const FRENCH_ORDER = new Intl.Collator('fr', { sensitivity: 'base' });

/** Texts of a list without blanks nor repetitions, whatever the case and the accents. */
export function distinctTexts(texts: string[]): string[] {
  return texts
    .map((text) => text.trim())
    .filter(
      (text, index, all) =>
        text && all.findIndex((other) => FRENCH_ORDER.compare(other, text) === 0) === index,
    );
}

export const inFrenchOrder = (texts: string[]): string[] => [...texts].sort(FRENCH_ORDER.compare);

/**
 * Reads the dishes of these menus at once, then gives those of each menu in its
 * order. A dish removed from the catalogue stays on the menus that serve it.
 */
export async function readMenuDishes(
  db: Pick<Prisma.TransactionClient, 'dish'>,
  tenantId: string,
  menus: Array<{ dishIds: string[] }>,
): Promise<(menu: { dishIds: string[] }) => MenuDish[]> {
  const ids = [...new Set(menus.flatMap((menu) => menu.dishIds))];
  const dishes = await db.dish.findMany({
    where: { tenantId, id: { in: ids } },
    select: { id: true, name: true, allergens: true, ingredients: true },
  });
  const byId = new Map(dishes.map((dish) => [dish.id, dish]));
  return (menu) => menu.dishIds.flatMap((id) => byId.get(id) ?? []);
}

/** What is served on each of these days: the dishes of the catalogue, then the words of the menu. */
export async function dishesServedOn(
  db: Pick<Prisma.TransactionClient, 'dish' | 'canteenMenu'>,
  tenantId: string,
  days: Date[],
): Promise<(day: Date) => ServedDish[]> {
  const menus = await db.canteenMenu.findMany({
    where: { tenantId, deletedAt: null, date: { in: days } },
  });
  const dishesOf = await readMenuDishes(db, tenantId, menus);
  const byDay = new Map(
    menus.map((menu) => {
      const words = [menu.starter, menu.main, menu.dessert, menu.vegetarian];
      const served: ServedDish[] = [
        ...dishesOf(menu).map(({ name, allergens, ingredients }) => ({
          name,
          contains: [...allergens, ...ingredients, name],
        })),
        ...distinctTexts(words.map((text) => text ?? '')).map((name) => ({
          name,
          contains: [name],
        })),
      ];
      return [menu.date.getTime(), served];
    }),
  );
  return (day) => byDay.get(day.getTime()) ?? [];
}
