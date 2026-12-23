'use client';

import { useEffect } from 'react';

import { keepInHead } from './keep-in-head';

/** The address of the picture, then what describes that of Klasso. */
const ATTRIBUTES = ['href', 'type', 'sizes'] as const;

/** Shows the icon of the school in the browser tab; without one, leaves that of Klasso. */
export function useTabIcon(url: string | null): void {
  useEffect(() => {
    if (!url) return;
    const ofKlasso = new Map<Element, (string | null)[]>();
    const stop = keepInHead(() => {
      for (const link of document.head.querySelectorAll('link[rel="icon"]')) {
        if (link.getAttribute('href') === url) continue;
        ofKlasso.set(
          link,
          ATTRIBUTES.map((name) => link.getAttribute(name)),
        );
        ATTRIBUTES.forEach((name) => link.removeAttribute(name));
        link.setAttribute('href', url);
      }
    });
    return () => {
      stop();
      ofKlasso.forEach((values, link) => {
        ATTRIBUTES.forEach((name, i) => {
          const value = values[i];
          if (typeof value === 'string') link.setAttribute(name, value);
        });
      });
    };
  }, [url]);
}
