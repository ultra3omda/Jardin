import type { Messages } from 'next-intl';

import type { DomainId } from './domain-looks';
import type { PageId } from './icons';

type MenuTexts = Messages['shell'];

/** A page of the menu. `useMenu` writes its name, a text of `shell.pages`. */
export interface MenuPage {
  id: PageId;
  name: keyof MenuTexts['pages'];
  href: string;
  /** The subject it stands under in its domain, a text of `shell.groups`. */
  group?: keyof MenuTexts['groups'];
  /** The page whose tabs lead to it: the menu shows that one only. */
  under?: PageId;
}

/** A domain of the menu. `useMenu` writes its name, a text of `shell.domains`. */
export interface MenuDomain {
  id: DomainId;
  name: keyof MenuTexts['domains'];
  items: MenuPage[];
}

/** A page under the name and the address of its id, unless told otherwise. */
export function page(
  id: PageId,
  { name = id, href = `/${id}`, ...place }: Partial<Omit<MenuPage, 'id'>> = {},
): MenuPage {
  return { id, name, href, ...place };
}

/** Pages of one subject, under its name in the menu. */
export function group(name: NonNullable<MenuPage['group']>, pages: MenuPage[]): MenuPage[] {
  return pages.map((one) => ({ ...one, group: name }));
}

export function domain(id: DomainId, name: MenuDomain['name'], items: MenuPage[]): MenuDomain {
  return { id, name, items };
}

export const ACCOUNT = domain('compte', 'account', [page('profile')]);
