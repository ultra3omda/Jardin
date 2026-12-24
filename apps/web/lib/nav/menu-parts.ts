import type { Messages } from 'next-intl';

import type { PageId } from './icons';

type MenuTexts = Messages['shell'];

/** A page of the menu. `useMenu` writes its name, a text of `shell.pages`. */
export interface MenuPage {
  id: PageId;
  name: keyof MenuTexts['pages'];
  href: string;
}

/** A domain of the menu. `useMenu` writes its name, a text of `shell.domains`. */
export interface MenuDomain {
  id: string;
  name: keyof MenuTexts['domains'];
  items: MenuPage[];
}

/** A page under the name and the address of its id, unless told otherwise. */
export function page(
  id: PageId,
  { name = id, href = `/${id}` }: Partial<Omit<MenuPage, 'id'>> = {},
): MenuPage {
  return { id, name, href };
}

export function domain(id: string, name: MenuDomain['name'], items: MenuPage[]): MenuDomain {
  return { id, name, items };
}

export const ACCOUNT = domain('compte', 'account', [page('profile')]);
