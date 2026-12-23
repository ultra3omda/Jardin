import { isItemActive } from './active';
import type { NavItem, NavSection } from './menu';

export interface CurrentPage {
  section: NavSection;
  item: NavItem;
}

/** Pages that no menu shows: they are reached from the bell or from a card. */
const PAGES_OUTSIDE_THE_MENU = [
  { href: '/notifications', label: 'Notifications' },
  { href: '/children', label: 'Mon enfant' },
];

/** Pages whose address is under one entry of the menu, and that are opened from another. */
const OPENED_FROM = [
  { page: /\/classes\/[^/]+\/grades$/, entry: '/notes' },
  { page: /\/students\/[^/]+\/bulletin$/, entry: '/bulletins' },
];

/**
 * The entry of the menu a page belongs to. The most precise one wins: `/canteen/dishes` has
 * an entry of its own, although its address is also under the one of `/canteen`.
 */
export function currentPage(sections: NavSection[], pathname: string): CurrentPage | undefined {
  const address = OPENED_FROM.find(({ page }) => page.test(pathname))?.entry ?? pathname;
  return sections
    .flatMap((section) => section.items.map((item) => ({ section, item })))
    .filter(({ item }) => isItemActive(address, item.href))
    .reduce<CurrentPage | undefined>(
      (best, page) => (best && best.item.href.length >= page.item.href.length ? best : page),
      undefined,
    );
}

/** Name of the browser tab, so that several open pages can be told apart. */
export function pageTitle(sections: NavSection[], pathname: string): string | undefined {
  const label =
    currentPage(sections, pathname)?.item.label ??
    PAGES_OUTSIDE_THE_MENU.find(({ href }) => isItemActive(pathname, href))?.label;
  return label && `${label} — Klasso`;
}
