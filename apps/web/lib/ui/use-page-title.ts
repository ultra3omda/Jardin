'use client';

import { useEffect } from 'react';

/**
 * Names the browser tab after the page; without a name, leaves the general title.
 *
 * The pages of the back-office are client components, which cannot export `metadata`. Next
 * writes the general title again each time it opens a page, sometimes after this effect has
 * run: the observer puts the name back.
 */
export function usePageTitle(title: string | undefined): void {
  useEffect(() => {
    if (!title) return;
    const nameTab = () => {
      if (document.title !== title) document.title = title;
    };
    nameTab();
    const observer = new MutationObserver(nameTab);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}
