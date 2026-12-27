'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useState } from 'react';

import { currentPage } from '@/lib/nav/current-page';
import type { DomainId } from '@/lib/nav/domain-looks';
import { useMenu } from '@/lib/nav/use-menu';

const FIRST_PAGE = '/dashboard';

interface Choice {
  /** The page it was made from: it is forgotten on another one. */
  from: string;
  /** The domain that was opened; `null` when the one of the page was closed. */
  opened: DomainId | null;
}

/** The domains of the menu, the page that is read, and the one domain whose pages are shown. */
export function useDomains() {
  const pathname = usePathname() ?? '';
  const [choice, setChoice] = useState<Choice>();
  // On another page, what was opened is forgotten, and stays so when the person comes back.
  if (choice && choice.from !== pathname) setChoice(undefined);
  const sections = useMenu();
  const page = currentPage(sections, pathname);
  const openId = choice?.from === pathname ? choice.opened : (page?.section.id ?? null);

  /** Opens a domain, in place of the one that was open; closes it when it is that one. */
  const toggle = useCallback(
    (id: DomainId) => setChoice({ from: pathname, opened: id === openId ? null : id }),
    [pathname, openId],
  );

  return {
    sections,
    /** The page that is read, and its domain: a few, such as the notifications, have none. */
    page,
    openId,
    toggle,
    home: sections[0]?.items[0]?.href ?? FIRST_PAGE,
  };
}
