'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { isItemActive } from './active';
import { currentPage } from './current-page';
import { useMenu } from './use-menu';

/** Pages that no menu shows: they are reached from the bell or from a card. */
const PAGES_OUTSIDE_THE_MENU = [
  { href: '/notifications', name: 'notifications' },
  { href: '/children', name: 'myChildren' },
] as const;

/** The name of the page on screen, as the menu writes it. */
export function usePageName(): string | undefined {
  const pathname = usePathname() ?? '';
  const menu = useMenu();
  const t = useTranslations('shell.pages');

  const entry = currentPage(menu, pathname);
  if (entry) return entry.item.label;
  const other = PAGES_OUTSIDE_THE_MENU.find(({ href }) => isItemActive(pathname, href));
  return other && t(other.name);
}
