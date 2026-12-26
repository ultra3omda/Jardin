'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useState } from 'react';

import { currentPage } from '@/lib/nav/current-page';
import { useMenu } from '@/lib/nav/use-menu';

const FIRST_PAGE = '/dashboard';
const NONE = '';

/** The domains of the menu, the one of the page, and the one the person looks at from there. */
export function useDomains() {
  const pathname = usePathname() ?? '';
  const [looking, setLooking] = useState({ from: pathname, domain: NONE });
  const sections = useMenu();
  const page = currentPage(sections, pathname);
  // What is looked at from this page, until the person goes to another one.
  const chosen = sections.find(({ id }) => looking.from === pathname && id === looking.domain);

  const lookAt = useCallback(
    (id: string) => setLooking({ from: pathname, domain: id }),
    [pathname],
  );
  const stopLooking = useCallback(() => lookAt(NONE), [lookAt]);

  return {
    sections,
    page,
    /** The domain the person asked for from this page, if they did. */
    chosen,
    /** That one, or the one of the page: a few pages, such as the notifications, have none. */
    domain: chosen ?? page?.section,
    home: sections[0]?.items[0]?.href ?? FIRST_PAGE,
    lookAt,
    stopLooking,
  };
}
