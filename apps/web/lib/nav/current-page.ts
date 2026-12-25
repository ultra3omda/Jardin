import { isItemActive } from './active';

interface Pages {
  items: { href: string }[];
}

export interface CurrentPage<Section extends Pages> {
  section: Section;
  item: Section['items'][number];
}

/** Pages whose address is under one entry of the menu, and that are opened from another. */
const OPENED_FROM = [
  { page: /\/classes\/[^/]+\/grades$/, entry: '/notes' },
  { page: /\/students\/[^/]+\/bulletin$/, entry: '/bulletins' },
];

/**
 * The entry of the menu a page belongs to. The most precise one wins: `/canteen/dishes` has
 * an entry of its own, although its address is also under the one of `/canteen`.
 */
export function currentPage<Section extends Pages>(
  sections: Section[],
  pathname: string,
): CurrentPage<Section> | undefined {
  const address = OPENED_FROM.find(({ page }) => page.test(pathname))?.entry ?? pathname;
  return sections
    .flatMap((section) => section.items.map((item) => ({ section, item })))
    .filter(({ item }) => isItemActive(address, item.href))
    .reduce<CurrentPage<Section> | undefined>(
      (best, page) => (best && best.item.href.length >= page.item.href.length ? best : page),
      undefined,
    );
}
