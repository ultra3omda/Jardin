'use client';

import { useEffect } from 'react';

import { keepInHead } from './keep-in-head';

/** Shows the icon of the school in the browser tab; without one, leaves that of Klasso. */
export function useTabIcon(url: string | null): void {
  useEffect(() => {
    if (!url) return;
    return keepInHead(() => {
      for (const link of document.head.querySelectorAll('link[rel="icon"]')) {
        if (link.getAttribute('href') === url) continue;
        link.setAttribute('href', url);
        // They describe the picture of Klasso.
        link.removeAttribute('type');
        link.removeAttribute('sizes');
      }
    });
  }, [url]);
}
