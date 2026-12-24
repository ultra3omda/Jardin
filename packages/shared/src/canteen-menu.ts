/** What a menu serves: courses written by hand, and dishes taken from the catalogue. */
interface ServedMenu {
  starter: string | null;
  main: string | null;
  dessert: string | null;
  vegetarian: string | null;
  dishes: readonly { name: string }[];
}

const plain = (text: string | null): string | undefined => text?.trim().toLowerCase();

/** The dishes of a menu that none of its courses names already: said twice, they look like more. */
export function dishesBesideCourses(menu: ServedMenu): string[] {
  const named = [menu.starter, menu.main, menu.dessert, menu.vegetarian].map(plain);
  return menu.dishes.map(({ name }) => name).filter((name) => !named.includes(plain(name)));
}
